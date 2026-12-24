// Tổng quan quản trị: số liệu nhanh, xu hướng 30 ngày, việc cần xử lý và đơn gần đây.
// Mọi con số được tính từ API hiện có; không có API nào thì phần đó hiện "—" chứ không làm hỏng trang.
const message = document.getElementById("message");
const DAY = 86400000;
const VN_OFFSET = 7 * 3600000;

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

// Khóa ngày theo giờ Việt Nam, dạng yyyy-mm-dd.
function dayKey(value) {
    const date = toVietnamDate(value);
    return date ? new Date(date.getTime() + VN_OFFSET).toISOString().slice(0, 10) : "";
}
function lastDays(count) {
    const today = Date.now();
    return Array.from({ length: count }, (_, index) => dayKey(new Date(today - (count - 1 - index) * DAY)));
}
function shortDay(key) {
    const [, month, day] = key.split("-");
    return `${day}/${month}`;
}
function compactMoney(value) {
    if (value >= 1e9) return `${(value / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ`;
    if (value >= 1e6) return `${(value / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr`;
    if (value >= 1e3) return `${Math.round(value / 1e3)}k`;
    return String(value);
}
function bookingCreatedAt(booking) {
    return booking.createdAt || booking.startDate;
}
async function safeApi(path) {
    try {
        return await Market.api(path);
    } catch {
        return null;
    }
}

function trend(current, previous) {
    if (!previous && !current) return `<em class="dash-trend">Chưa có dữ liệu 2 tuần qua</em>`;
    if (!previous) return `<em class="dash-trend is-up">▲ Mới so với 7 ngày trước</em>`;
    const change = Math.round(((current - previous) / previous) * 100);
    if (change === 0) return `<em class="dash-trend">Không đổi so với 7 ngày trước</em>`;
    return `<em class="dash-trend ${change > 0 ? "is-up" : "is-down"}">${change > 0 ? "▲" : "▼"} ${Math.abs(change)}% so với 7 ngày trước</em>`;
}
function sumRange(series, from, to) {
    return series.slice(from, to).reduce((total, item) => total + item.value, 0);
}

// Biểu đồ cột một chuỗi: cột mảnh, đầu bo 4px, lưới nhạt, chú thích khi rê chuột / chạm.
function barChart(container, series, format) {
    const draw = () => {
        const width = Math.max(240, container.clientWidth);
        const height = 220;
        const pad = { top: 12, right: 8, bottom: 26, left: 52 };
        const plotW = width - pad.left - pad.right;
        const plotH = height - pad.top - pad.bottom;
        const max = Math.max(...series.map((item) => item.value));
        const niceMax = max > 0 ? niceCeil(max) : 1;
        const step = plotW / series.length;
        const barW = Math.max(3, Math.min(22, step - 2));
        const y = (value) => pad.top + plotH - (value / niceMax) * plotH;
        const grid = [0, 0.5, 1]
            .map((ratio) => {
                const value = niceMax * ratio;
                const top = y(value);
                return `<line x1="${pad.left}" x2="${width - pad.right}" y1="${top}" y2="${top}" class="dash-grid${ratio === 0 ? " is-base" : ""}"/><text x="${pad.left - 8}" y="${top + 4}" text-anchor="end" class="dash-axis">${format.axis(value)}</text>`;
            })
            .join("");
        const bars = series
            .map((item, index) => {
                const x = pad.left + index * step + (step - barW) / 2;
                const top = y(item.value);
                const h = pad.top + plotH - top;
                const radius = Math.min(4, barW / 2, h);
                const path =
                    h > 0
                        ? `M${x},${pad.top + plotH}V${top + radius}Q${x},${top} ${x + radius},${top}H${x + barW - radius}Q${x + barW},${top} ${x + barW},${top + radius}V${pad.top + plotH}Z`
                        : "";
                return `<g class="dash-bar" data-index="${index}">${path ? `<path d="${path}"/>` : ""}<rect class="dash-hit" x="${pad.left + index * step}" y="${pad.top}" width="${step}" height="${plotH + pad.bottom}"/></g>`;
            })
            .join("");
        const ticks = series
            .map((item, index) =>
                index % 7 === series.length % 7 || index === series.length - 1
                    ? `<text x="${pad.left + index * step + step / 2}" y="${height - 6}" text-anchor="middle" class="dash-axis">${index === series.length - 1 ? "Hôm nay" : shortDay(item.key)}</text>`
                    : "",
            )
            .join("");
        container.innerHTML = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">${grid}${bars}${ticks}</svg><div class="dash-tip" hidden></div>
            <table class="sr-only"><caption>${escapeText(container.getAttribute("aria-label") || "")}</caption><tbody>${series.map((item) => `<tr><th>${shortDay(item.key)}</th><td>${format.full(item.value)}</td></tr>`).join("")}</tbody></table>`;
        const tip = container.querySelector(".dash-tip");
        const show = (group) => {
            container.querySelectorAll(".dash-bar.is-active").forEach((bar) => bar.classList.remove("is-active"));
            if (!group) {
                tip.hidden = true;
                return;
            }
            group.classList.add("is-active");
            const item = series[Number(group.dataset.index)];
            tip.innerHTML = `<span>${formatDateOnly(`${item.key}T00:00:00`)}</span><strong>${format.full(item.value)}</strong>`;
            tip.hidden = false;
            const hit = group.querySelector(".dash-hit");
            const centre = Number(hit.getAttribute("x")) + Number(hit.getAttribute("width")) / 2;
            tip.style.left = `${Math.min(width - tip.offsetWidth / 2 - 4, Math.max(tip.offsetWidth / 2 + 4, centre))}px`;
            tip.style.top = `${Math.max(0, y(item.value) - tip.offsetHeight - 10)}px`;
        };
        const svg = container.querySelector("svg");
        svg.addEventListener("pointermove", (event) => show(event.target.closest(".dash-bar")));
        svg.addEventListener("pointerleave", () => show(null));
    };
    draw();
    let frame = 0;
    new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(draw);
    }).observe(container);
}
function niceCeil(value) {
    const power = 10 ** Math.floor(Math.log10(value));
    const unit = [1, 2, 2.5, 5, 10].find((step) => step * power >= value);
    return unit * power;
}

function taskRow(href, label, count, hint) {
    return `<a class="dash-task${count ? " has-work" : ""}" href="${href}"><span class="dash-task-count">${count ?? "—"}</span><span><strong>${label}</strong><small>${hint}</small></span><span class="dash-task-go" aria-hidden="true">→</span></a>`;
}

async function loadDashboard() {
    if (!localStorage.getItem("token")) {
        showMessage("Bạn cần đăng nhập trước.", "error");
        return;
    }
    const [summary, bookings, licenses, risks, tickets] = await Promise.all([
        safeApi("/dashboard"),
        safeApi("/rental-bookings"),
        safeApi("/driver-license/pending"),
        safeApi("/risk-alerts?status=Open"),
        safeApi("/support-tickets"),
    ]);
    if (!summary && !bookings) {
        showMessage("Không thể tải dữ liệu tổng quan. Kiểm tra quyền quản trị hoặc kết nối máy chủ.", "error");
        return;
    }
    const list = Array.isArray(bookings) ? bookings : [];
    const days = lastDays(30);
    const revenueByDay = Object.fromEntries(days.map((key) => [key, 0]));
    const bookingsByDay = Object.fromEntries(days.map((key) => [key, 0]));
    let pendingTransfers = 0;
    for (const booking of list) {
        const created = dayKey(bookingCreatedAt(booking));
        if (created in bookingsByDay) bookingsByDay[created] += 1;
        for (const tx of booking.transactions || []) {
            if (tx.status === "PendingConfirmation") pendingTransfers += 1;
            if (tx.status !== "Paid" || !["Rental", "ExtraFee"].includes(tx.kind)) continue;
            const paid = dayKey(tx.createdAt);
            if (paid in revenueByDay) revenueByDay[paid] += Number(tx.amount) || 0;
        }
    }
    const revenue = days.map((key) => ({ key, value: revenueByDay[key] }));
    const created = days.map((key) => ({ key, value: bookingsByDay[key] }));
    const licenseCount = Array.isArray(licenses) ? licenses.length : null;
    const riskItems = Array.isArray(risks) ? risks : risks?.items;
    const riskCount = Array.isArray(riskItems) ? riskItems.filter((alert) => alert.status === "Open").length : null;
    const payCount = pendingTransfers;
    const awaitingHost = list.filter((booking) => booking.status === "Pending").length;
    const ticketCount = Array.isArray(tickets) ? tickets.filter((ticket) => ticket.status === "Open" && !ticket.staffReply).length : null;
    const totalTasks = [licenseCount, riskCount, payCount, awaitingHost, ticketCount].reduce((total, count) => total + (count || 0), 0);
    const running = list.filter((booking) =>
        ["InProgress", "AwaitingHandoverConfirmation", "AwaitingReturnConfirmation"].includes(booking.status),
    ).length;

    const revenue7 = sumRange(revenue, 23, 30);
    const revenuePrev = sumRange(revenue, 16, 23);
    const created7 = sumRange(created, 23, 30);
    const createdPrev = sumRange(created, 16, 23);
    document.getElementById("dashboardKpis").innerHTML = `
        <div class="dash-kpi"><span>Doanh thu 7 ngày</span><strong>${Market.money(revenue7)}</strong>${trend(revenue7, revenuePrev)}</div>
        <div class="dash-kpi"><span>Đơn mới 7 ngày</span><strong>${created7}</strong>${trend(created7, createdPrev)}</div>
        <div class="dash-kpi"><span>Xe đang chạy</span><strong>${running}<small> / ${summary?.totalCars ?? "—"} xe</small></strong><em class="dash-trend">${summary?.totalUsers ?? "—"} người dùng trên hệ thống</em></div>
`;

    const revenue30 = sumRange(revenue, 0, 30);
    const created30 = sumRange(created, 0, 30);
    document.getElementById("revenueTotal").textContent = `Tổng ${Market.money(revenue30)} · tiền thuê và phụ phí đã đối soát`;
    document.getElementById("bookingTotal").textContent = `${created30} đơn được tạo`;
    barChart(document.getElementById("revenueChart"), revenue, { axis: compactMoney, full: (value) => Market.money(value) });
    barChart(document.getElementById("bookingChart"), created, {
        axis: (value) => (Number.isInteger(value) ? String(value) : ""),
        full: (value) => `${value} đơn`,
    });

    document.getElementById("dashTodoNote").textContent = totalTasks ? `${totalTasks} việc đang chờ` : "Đã xử lý hết";
    document.getElementById("dashboardTasks").innerHTML = [
        taskRow("./admin-driver-license.html", "GPLX chờ duyệt", licenseCount, "Cần duyệt trước giờ giao xe"),
        taskRow("./risk-alerts.html?status=Open", "Cảnh báo rủi ro đang mở", riskCount, "Tài khoản, thanh toán hoặc hành trình bất thường"),
        taskRow("./admin-reconcile.html", "Khoản tiền chờ đối soát", payCount, "Khách báo đã chuyển, cần đối chiếu sao kê"),
        taskRow("./support.html", "Yêu cầu hỗ trợ chưa trả lời", ticketCount, "Khách đang chờ phản hồi từ sàn"),
        taskRow("./trips.html?tab=upcoming", "Đơn chờ chủ xe duyệt", awaitingHost, "Nhắc chủ xe phản hồi trước khi hết hạn giữ chỗ"),
    ].join("");

    const statuses = [
        ["Chờ duyệt", summary?.pendingBookings, "wait"],
        ["Đã xác nhận", summary?.confirmedBookings, "ok"],
        ["Đang thuê", summary?.inProgressBookings, "live"],
        ["Hoàn tất", summary?.completedBookings, "done"],
        ["Đã hủy", summary?.cancelledBookings, "danger"],
        ["Hết hạn giữ chỗ", list.filter((booking) => booking.status === "Expired").length, "danger"],
    ];
    document.getElementById("dashboardStatus").innerHTML = `<dl class="dash-status">${statuses
        .map(([label, count, tone]) => `<div><dt><span class="trip-chip trip-chip--${tone}">${label}</span></dt><dd>${count ?? "—"}</dd></div>`)
        .join("")}<div class="dash-status-total"><dt>Tổng số đơn</dt><dd>${summary?.totalBookings ?? list.length}</dd></div></dl>`;

    const recent = [...list].sort((a, b) => new Date(bookingCreatedAt(b)) - new Date(bookingCreatedAt(a))).slice(0, 5);
    // Màn hình hẹp: danh sách gọn thay cho bảng (bảng biến thành thẻ cao trên điện thoại).
    const recentList = recent
        .map((b) => `<a class="host-up" href="./trip.html?id=${b.id}"><span class="host-up-when">#${b.id} · ${escapeText(b.customer?.fullName || "—")}</span><strong>${escapeText(b.car.brand)} ${escapeText(b.car.model)}</strong><small>${Market.date(b.startDate)} · ${Market.money(b.totalPrice)}</small><span class="trip-chip trip-chip--${dashTone(b.status)}">${escapeText(Market.status(b.status))}</span></a>`)
        .join("");
    document.getElementById("recentBookings").innerHTML = recent.length
        ? `<div class="dash-recent-list">${recentList}</div><div class="table-wrap dash-recent-table"><table><thead><tr><th>Đơn</th><th>Xe</th><th>Khách</th><th>Thời gian thuê</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>${recent
              .map(
                  (b) => `<tr><td><a href="./trip.html?id=${b.id}">#${b.id}</a></td><td>${escapeText(b.car.brand)} ${escapeText(b.car.model)}</td><td>${escapeText(b.customer?.fullName || "—")}</td><td>${Market.date(b.startDate)}<br><small>đến ${Market.date(b.endDate)}</small></td><td>${Market.money(b.totalPrice)}</td><td><span class="trip-chip trip-chip--${dashTone(b.status)}">${escapeText(Market.status(b.status))}</span></td></tr>`,
              )
              .join("")}</tbody></table></div>`
        : `<p class="trip-empty">Chưa có đơn nào trên sàn.</p>`;
    document.getElementById("dashUpdated").textContent = `Cập nhật ${formatDateTime(new Date())}`;
}
function dashTone(status) {
    if (["Cancelled", "Expired"].includes(status)) return "danger";
    if (status === "InProgress") return "live";
    if (status === "Completed") return "done";
    if (status === "Confirmed") return "ok";
    return "wait";
}

loadDashboard().catch((error) => {
    showMessage("Không thể kết nối đến máy chủ.", "error");
    console.error(error);
});
// Số liệu 30 ngày gập mặc định để việc cần xử lý và đơn mới nằm trong tầm mắt; nhớ lựa chọn mở / gập của người dùng.
(() => {
    const stats = document.getElementById("dashStats");
    stats.open = localStorage.getItem("rc.dashStats") === "open";
    stats.addEventListener("toggle", () => localStorage.setItem("rc.dashStats", stats.open ? "open" : "closed"));
})();
