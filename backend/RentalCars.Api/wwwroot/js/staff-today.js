// Việc hôm nay của nhân viên: xe cần giao / nhận trong ngày (kể cả đã trễ) và các hàng chờ cần người xử lý.
const TODAY_HANDOVER = ["Confirmed", "AwaitingDeposit", "AwaitingHandoverConfirmation"];
const TODAY_RETURN = ["InProgress", "AwaitingReturnConfirmation"];

function todayKey(value) {
    const date = toVietnamDate(value);
    return date ? new Date(date.getTime() + 7 * 3600000).toISOString().slice(0, 10) : "";
}
async function todayApi(path) {
    try {
        return await Market.api(path);
    } catch {
        return null;
    }
}
function todayTrip(b, when, late, note) {
    return `<a class="host-up today-trip${late ? " is-late" : ""}" href="./trip.html?id=${b.id}">
        <span class="host-up-when">${late ? "Đã trễ · " : ""}${when}</span>
        <strong>#${b.id} · ${escapeText(b.car.brand)} ${escapeText(b.car.model)}</strong>
        <small>${escapeText(b.customer?.fullName || "")}${b.customer?.phoneNumber ? ` · ${escapeText(b.customer.phoneNumber)}` : ""} · ${escapeText(b.deliveryAddress || b.car.rentalLocation || "")}</small>
        <span class="trip-chip trip-chip--${late ? "danger" : "wait"}">${note}</span>
    </a>`;
}
function queueRow(href, label, count, hint) {
    return `<a class="dash-task${count ? " has-work" : ""}" href="${href}"><span class="dash-task-count">${count ?? "—"}</span><span><strong>${label}</strong><small>${hint}</small></span><span class="dash-task-go" aria-hidden="true">→</span></a>`;
}

async function loadToday() {
    const [bookings, licenses, risks, tickets] = await Promise.all([
        todayApi("/rental-bookings"),
        todayApi("/driver-license/pending"),
        todayApi("/risk-alerts?status=Open"),
        todayApi("/support-tickets"),
    ]);
    if (!bookings) throw new Error("Không tải được danh sách chuyến. Kiểm tra quyền nhân viên hoặc kết nối máy chủ.");
    const now = Date.now();
    const today = todayKey(new Date());
    const user = Market.user();
    document.getElementById("todayTitle").textContent = `Chào ${user?.fullName || user?.email || "bạn"}`;
    document.getElementById("todayDate").textContent = new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" });

    const handovers = bookings
        .filter((b) => TODAY_HANDOVER.includes(b.status) && todayKey(b.startDate) <= today)
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    const returns = bookings
        .filter((b) => TODAY_RETURN.includes(b.status) && todayKey(b.endDate) <= today)
        .sort((a, b) => new Date(a.endDate) - new Date(b.endDate));
    const handoverNote = { Confirmed: "Chưa lập biên bản", AwaitingDeposit: "Khách chưa trả trước", AwaitingHandoverConfirmation: "Chờ khách xác nhận" };
    const returnNote = { InProgress: "Chưa lập biên bản trả", AwaitingReturnConfirmation: "Chờ khách xác nhận" };
    document.getElementById("todayHandovers").innerHTML =
        handovers
            .map((b) => todayTrip(b, `Nhận ${Market.date(b.startDate)}`, toVietnamDate(b.startDate).getTime() < now && b.status !== "AwaitingHandoverConfirmation", handoverNote[b.status]))
            .join("") || '<p class="trip-empty">Không có xe nào cần giao hôm nay.</p>';
    document.getElementById("todayReturns").innerHTML =
        returns
            .map((b) => todayTrip(b, `Trả ${Market.date(b.endDate)}`, toVietnamDate(b.endDate).getTime() < now && b.status === "InProgress", returnNote[b.status]))
            .join("") || '<p class="trip-empty">Không có xe nào cần nhận lại hôm nay.</p>';

    const transactions = bookings.flatMap((b) => b.transactions || []);
    const toConfirm = transactions.filter((t) => t.status === "PendingConfirmation").length;
    const toRefund = transactions.filter((t) => t.status === "PendingRefund").length;
    const licenseCount = Array.isArray(licenses) ? licenses.length : null;
    const riskItems = Array.isArray(risks) ? risks : risks?.items;
    const riskCount = Array.isArray(riskItems) ? riskItems.filter((alert) => alert.status === "Open").length : null;
    const ticketCount = Array.isArray(tickets) ? tickets.filter((ticket) => ticket.status === "Open" && !ticket.staffReply).length : null;
    const cancelRequests = bookings.flatMap((b) => b.cancellations || []).filter((c) => c.status === "Pending").length;

    document.getElementById("todayQueue").innerHTML = [
        queueRow("./admin-reconcile.html?tab=confirm", "Tiền chờ đối soát", toConfirm, "Khách báo đã chuyển, đối chiếu sao kê"),
        queueRow("./admin-reconcile.html?tab=refund", "Khoản cần hoàn tiền", toRefund, "Chuyển trả rồi ghi nhận mã giao dịch"),
        queueRow("./support.html", "Hỗ trợ chưa trả lời", ticketCount, "Khách đang chờ phản hồi"),
        queueRow("./admin-driver-license.html", "GPLX chờ duyệt", licenseCount, "Khách chưa đặt được xe khi chưa duyệt"),
        queueRow("./risk-alerts.html?status=Open", "Cảnh báo rủi ro mở", riskCount, "Xem và kết luận từng cảnh báo"),
        queueRow("./trips.html?tab=upcoming", "Yêu cầu hủy chờ duyệt", cancelRequests, "Mở chuyến để duyệt hoặc từ chối hủy"),
    ].join("");

    const late = handovers.filter((b) => toVietnamDate(b.startDate).getTime() < now && b.status !== "AwaitingHandoverConfirmation").length +
        returns.filter((b) => toVietnamDate(b.endDate).getTime() < now && b.status === "InProgress").length;
    const queueTotal = [toConfirm, toRefund, ticketCount, licenseCount, riskCount, cancelRequests].reduce((sum, count) => sum + (count || 0), 0);
    document.getElementById("todayKpis").innerHTML = `
        <div class="dash-kpi"><span>Xe cần giao</span><strong>${handovers.length}</strong><em class="dash-trend">trong hôm nay</em></div>
        <div class="dash-kpi"><span>Xe cần nhận lại</span><strong>${returns.length}</strong><em class="dash-trend">trong hôm nay</em></div>
        <div class="dash-kpi${late ? " is-alert" : ""}"><span>Đã trễ giờ</span><strong>${late}</strong><em class="dash-trend">${late ? "Gọi khách hoặc chủ xe ngay" : "Không có chuyến trễ"}</em></div>
        <div class="dash-kpi${queueTotal ? " is-alert" : ""}"><span>Hàng chờ</span><strong>${queueTotal}</strong><em class="dash-trend">${queueTotal ? "Xem mục Hàng chờ xử lý" : "Đã xử lý hết"}</em></div>`;
    document.getElementById("todayUpdated").textContent = `Cập nhật ${formatDateTime(new Date())}`;
}
Market.run(loadToday);
