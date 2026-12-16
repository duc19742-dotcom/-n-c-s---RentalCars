// Luồng màn hình: đọc booking → dựng thao tác theo vai trò → POST API → tải lại số dư và lịch sử.
// Việc ẩn nút chỉ hỗ trợ UX; tất cả quyền và điều kiện đều được kiểm tra lại tại Service.
const tripId = Number(new URLSearchParams(location.search).get("id"));
let currentTrip = null;
let publicSettings = null;
const tripActions = document.getElementById("tripActions");
const summary = document.getElementById("tripSummary");
function actionButton(action, label, id = "", tone = "") {
    return `<button type="button" data-action="${action}" data-id="${id}"${tone ? ` class="${tone}"` : ""}>${label}</button>`;
}
// Các bước của chuyến; trạng thái backend được quy về bước đang diễn ra.
const TRIP_STEPS = ["Đặt xe", "Chủ xe duyệt", "Thanh toán", "Nhận xe", "Trả xe", "Hoàn tất"];
const STEP_OF_STATUS = {
    Pending: 1,
    AwaitingDeposit: 2,
    Confirmed: 3,
    AwaitingHandoverConfirmation: 3,
    InProgress: 4,
    AwaitingReturnConfirmation: 4,
    Completed: 6,
};
function statusTone(status) {
    if (["Cancelled", "Expired"].includes(status)) return "danger";
    if (status === "InProgress") return "live";
    if (status === "Completed") return "done";
    if (status === "Confirmed") return "ok";
    return "wait";
}
function renderSteps(b) {
    const stopped = !(b.status in STEP_OF_STATUS);
    const current = stopped ? -1 : STEP_OF_STATUS[b.status];
    const hint = {
        AwaitingHandoverConfirmation: "Chờ khách xác nhận",
        AwaitingReturnConfirmation: "Chờ khách xác nhận",
        InProgress: "Đang thuê",
    }[b.status];
    const steps = document.getElementById("tripSteps");
    steps.classList.toggle("is-stopped", stopped);
    steps.innerHTML = TRIP_STEPS.map((label, index) => {
        const state = stopped ? "" : index < current ? "is-done" : index === current ? "is-current" : "";
        return `<li class="${state}"${state === "is-current" ? ' aria-current="step"' : ""}><span class="trip-step-dot">${index < current ? "✓" : index + 1}</span><span class="trip-step-label">${label}${state === "is-current" && hint ? `<small>${hint}</small>` : ""}</span></li>`;
    }).join("");
}
function tripDays(b) {
    const hours = (toVietnamDate(b.endDate) - toVietnamDate(b.startDate)) / 3600000;
    return hours > 0 ? Math.max(1, Math.ceil(hours / 24)) : 0;
}
// Khoản khách còn phải chuyển theo từng loại, đã trừ tiền đang chờ chuyển / chờ đối soát.
function paymentDues(b) {
    const inFlight = (kind) =>
        (b.transactions || [])
            .filter((t) => t.kind === kind && ["PendingTransfer", "PendingConfirmation"].includes(t.status))
            .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
    const rentalNeed = Number(b.rentalPaid) < Number(b.depositRequired) ? Number(b.depositRequired) - Number(b.rentalPaid) : Number(b.rentalDue) || 0;
    return [
        ["Rental", Number(b.rentalPaid) < Number(b.depositRequired) ? "Tiền trả trước giữ chỗ" : "Tiền thuê", rentalNeed - inFlight("Rental")],
        ["SecurityDeposit", "Tiền bảo đảm", Number(b.securityDepositRequired) - Number(b.securityPaid) - inFlight("SecurityDeposit")],
        ["ExtraFee", "Phí phát sinh", Number(b.extraFees) - Number(b.extraPaid) - inFlight("ExtraFee")],
    ].filter(([, , amount]) => amount > 0);
}
const DEPOSIT_LABELS = {
    None: "Không cần đặt cọc",
    CashAtPickup: "Cọc tiền mặt khi nhận xe",
    Motorbike: "Cọc xe máy kèm giấy tờ khi nhận xe",
    Platform: "Cọc chuyển qua sàn",
};
// Nút thanh toán của khách: server tự tính số tiền theo kế hoạch (trả trước / trả hết), trình duyệt chỉ gợi ý con số.
function paymentButtons(b) {
    if (!["AwaitingDeposit", "Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation", "Completed"].includes(b.status))
        return b.status === "Pending" ? '<p class="trip-pay-note">Chủ xe nhận đơn xong bạn mới cần thanh toán.</p>' : "";
    const waiting = (kind) => (b.transactions || []).some((t) => t.kind === kind && t.status === "PendingConfirmation");
    const due = Number(b.rentalDue) || 0;
    const paid = Number(b.rentalPaid) || 0;
    const extraDue = Math.max(0, (Number(b.extraFees) || 0) - (Number(b.extraPaid) || 0));
    let html = "";
    if (due > 0 && waiting("Rental")) html += '<p class="trip-pay-note">Đang chờ ngân hàng xác nhận khoản bạn vừa chuyển.</p>';
    else if (due > 0 && b.status === "AwaitingDeposit" && paid < Number(b.depositRequired)) {
        html += actionButton("pay-deposit", `Trả trước ${Market.money(Number(b.depositRequired) - paid)} để giữ xe`, "", "btn-pay");
        html += actionButton("pay-full", `Trả hết ${Market.money(due)}`, "", "btn-pay-alt");
    } else if (due > 0) {
        html += actionButton("pay-full", `Thanh toán phần còn lại ${Market.money(due)}`, "", "btn-pay");
        if (["Confirmed", "AwaitingHandoverConfirmation"].includes(b.status))
            html += '<p class="trip-pay-note">Hoặc trả tiền mặt cho chủ xe khi nhận xe.</p>';
    }
    if (extraDue > 0 && !waiting("ExtraFee")) html += actionButton("pay-extra", `Thanh toán phụ phí ${Market.money(extraDue)}`, "", due > 0 ? "btn-pay-alt" : "btn-pay");
    return html ? `<div class="trip-pay-actions">${html}</div>` : "";
}
function depositState(b) {
    const method = b.depositMethod || "CashAtPickup";
    if (method === "None") return DEPOSIT_LABELS.None;
    const amount = method === "CashAtPickup" && Number(b.securityDepositRequired) ? ` · ${Market.money(b.securityDepositRequired)}` : "";
    const state = b.securityReturnedAt ? " · đã trả lại" : b.securityCollectedAt ? " · chủ xe đã nhận" : "";
    return `${DEPOSIT_LABELS[method] || method}${method === "Platform" ? "" : amount}${state}`;
}
// Các ô xác nhận tiền / cọc trong biên bản, theo đúng điều kiện server kiểm tra (InspectionService).
function inspectionChecks(b, isHost) {
    const handover = ["Confirmed", "AwaitingHandoverConfirmation"].includes(b.status);
    const method = b.depositMethod || "CashAtPickup";
    const due = Number(b.rentalDue) || 0;
    const rows = [];
    if (handover) {
        if (due > 0)
            rows.push(
                isHost
                    ? `<label class="inline-check"><input type="checkbox" name="collectedRemainder"> Tôi đã thu trực tiếp phần tiền thuê còn lại <strong>${Market.money(due)}</strong></label>`
                    : `<p class="trip-warn">Khách còn thiếu ${Market.money(due)}. Nhân viên chỉ giao xe khi khách đã chuyển khoản đủ.</p>`,
            );
        if (!["None", "Platform"].includes(method) && !b.securityCollectedAt)
            rows.push(
                `<label class="inline-check"><input type="checkbox" name="securityCollected" required> Đã nhận cọc: ${escapeText(DEPOSIT_LABELS[method] || method)}${method === "CashAtPickup" && Number(b.securityDepositRequired) ? ` (${Market.money(b.securityDepositRequired)})` : ""}</label><label>Ghi chú về cọc<input name="securityNote" maxlength="500" placeholder="${method === "Motorbike" ? "Biển số xe máy, giấy tờ đã giữ" : "Số tiền, người nhận"}"></label>`,
            );
    } else {
        rows.push('<label class="inline-check"><input type="checkbox" name="extraCollected"> Phụ phí đã thu trực tiếp (trừ vào cọc hoặc tiền mặt)</label>');
        if (!["None", "Platform"].includes(method) && b.securityCollectedAt && !b.securityReturnedAt)
            rows.push('<label class="inline-check"><input type="checkbox" name="securityReturned"> Đã trả lại cọc / tài sản thế chấp cho khách</label>');
    }
    return rows.length ? `<fieldset class="trip-checks"><legend>Tiền và cọc</legend>${rows.join("")}</fieldset>` : "";
}
function moneyRow(label, value, extra = "") {
    return `<div class="trip-money-row${extra}"><dt>${label}</dt><dd>${value}</dd></div>`;
}
// Theo dõi GPS: xem bản đồ khi chuyến đã/đang chạy; chia sẻ từ điện thoại chỉ khi đang trong thời gian thuê.
function trackingLinks(b, participant) {
    const sharing = ["AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation"].includes(b.status);
    if (!sharing && b.status !== "Completed") return "";
    return `<a class="trip-link" href="./tracking.html?bookingId=${b.id}">Theo dõi vị trí &amp; hành trình</a>${
        participant && sharing ? `<a class="trip-link" href="./tracker.html?bookingId=${b.id}">Chia sẻ GPS từ điện thoại này</a>` : ""
    }`;
}
// "còn 2 giờ 15 phút" tới một mốc thời gian (trống nếu đã qua).
function timeLeft(value) {
    const date = toVietnamDate(value);
    const minutes = date ? Math.round((date.getTime() - Date.now()) / 60000) : -1;
    if (minutes <= 0) return "";
    if (minutes < 60) return `còn ${minutes} phút`;
    if (minutes < 60 * 48) return `còn ${Math.floor(minutes / 60)} giờ${minutes % 60 ? ` ${minutes % 60} phút` : ""}`;
    return `còn ${Math.floor(minutes / 1440)} ngày`;
}
function jumpButton(target, label, tone = "") {
    return `<button type="button" data-jump="${target}"${tone ? ` class="${tone}"` : ""}>${label}</button>`;
}
// Thẻ "Bước tiếp theo": mỗi vai trò chỉ thấy một việc chính của mình ở trạng thái hiện tại.
function nextStep(b, { customer, host, admin, staff, detail }) {
    const place = escapeText(b.deliveryAddress || b.car.rentalLocation || "");
    const hold = b.holdExpiresAt ? `${Market.date(b.holdExpiresAt)}${timeLeft(b.holdExpiresAt) ? ` (${timeLeft(b.holdExpiresAt)})` : ""}` : "";
    const due = Number(b.rentalDue) || 0;
    const extraDue = Math.max(0, (Number(b.extraFees) || 0) - (Number(b.extraPaid) || 0));
    const method = b.depositMethod || "CashAtPickup";
    const tx = (status) => (b.transactions || []).find((t) => t.status === status);
    const report = (kind) => (kind === "handover" ? b.handover : b.returnReport);
    const contract = b.contractId ? actionButton("contract", "Xem hợp đồng") : "";
    const maps = place ? `<a class="trip-next-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.deliveryAddress || b.car.rentalLocation)}" target="_blank" rel="noopener">Chỉ đường</a>` : "";
    const call = (person) => (person?.phoneNumber ? `<a class="trip-next-link" href="tel:${escapeText(person.phoneNumber)}">Gọi ${escapeText(person.fullName || "")}</a>` : "");
    if (["Cancelled", "Expired"].includes(b.status))
        return {
            tone: "stop",
            title: b.status === "Expired" ? "Đơn đã hết hạn" : "Chuyến đã hủy",
            text: customer ? "Bạn không cần làm gì thêm. Khoản đã trả (nếu có) được hoàn về tài khoản nhận hoàn." : "Đơn này đã kết thúc.",
            actions: customer ? `<a class="btn-next" href="./cars.html">Tìm xe khác</a>` : "",
        };
    // Việc chờ nhân viên / admin được ưu tiên vì chặn cả khách lẫn chủ xe.
    if (staff) {
        const pending = tx("PendingConfirmation");
        if (pending)
            return {
                tone: "act",
                title: `Xác nhận khoản chuyển ${Market.money(pending.amount)}`,
                text: `Khách báo đã chuyển với nội dung <strong>${escapeText(pending.transferContent)}</strong>. Kiểm tra sao kê rồi xác nhận.`,
                actions: actionButton("confirm-payment", "Đã nhận tiền", pending.id, "btn-next") + actionButton("reject-payment", "Chưa nhận", pending.id),
            };
        const refund = tx("PendingRefund");
        if (refund)
            return {
                tone: "act",
                title: `Hoàn ${Market.money(refund.amount)} cho khách`,
                text: detail.refundAccount?.refundBankAccount ? `Chuyển tới ${escapeText(detail.refundAccount.refundBankName)} · ${escapeText(detail.refundAccount.refundBankAccount)} · ${escapeText(detail.refundAccount.refundAccountHolder)}.` : "Khách chưa khai báo tài khoản nhận hoàn.",
                actions: actionButton("refund", "Đã hoàn tiền", refund.id, "btn-next"),
            };
        if (b.cancellations.some((c) => c.status === "Pending"))
            return { tone: "act", title: "Yêu cầu hủy chờ duyệt", text: "Xem lý do, phí và số tiền hoàn trước khi duyệt.", actions: jumpButton("requestList", "Xem yêu cầu hủy", "btn-next") };
    }
    if (customer) {
        const early = (b.earlyReturnRefunds || []).find((r) => r.status === "PendingCustomer");
        if (early)
            return { tone: "act", title: `Chủ xe đề xuất hoàn ${Market.money(early.amount)}`, text: escapeText(early.reason), actions: actionButton("accept-early-refund", "Đồng ý khoản hoàn", "", "btn-next") + actionButton("reject-early-refund", "Chưa đồng ý") };
        switch (b.status) {
            case "Pending":
                return { tone: "wait", title: "Chờ chủ xe nhận đơn", text: `Chủ xe trả lời trước ${hold}. Bạn chưa cần thanh toán gì; có kết quả sẽ báo ngay trên chuông thông báo.` };
            case "AwaitingDeposit": {
                if ((b.transactions || []).some((t) => t.kind === "Rental" && t.status === "PendingConfirmation"))
                    return { tone: "wait", title: "Đang chờ ngân hàng xác nhận", text: "Thường chỉ mất vài phút. Tiền về là chuyến được xác nhận và bạn nhận thông báo." };
                const transfer = (b.transactions || []).find((t) => t.kind === "Rental" && t.status === "PendingTransfer");
                return {
                    tone: "act",
                    title: "Thanh toán để giữ xe",
                    text: `Hạn chót ${hold}. Quá hạn đơn tự hủy. Quét mã QR bằng app ngân hàng, tiền về là xong.`,
                    actions: transfer ? actionButton("show-qr", `Mở lại mã QR ${Market.money(transfer.amount)}`, transfer.id, "btn-next") : paymentButtons(b),
                };
            }
            case "Confirmed": {
                const bring = method === "Motorbike" ? " và xe máy kèm giấy tờ để cọc" : method === "CashAtPickup" && Number(b.securityDepositRequired) ? ` và ${Market.money(b.securityDepositRequired)} tiền cọc` : "";
                return {
                    tone: "ok",
                    title: `Nhận xe lúc ${Market.date(b.startDate)}`,
                    text: `Tại ${place}. Mang theo GPLX, CCCD${bring}.${due > 0 ? ` Còn ${Market.money(due)}: trả tiền mặt cho chủ xe hoặc chuyển khoản trước.` : ""}`,
                    actions: (due > 0 ? actionButton("pay-full", `Chuyển khoản ${Market.money(due)}`, "", "btn-next") : "") + maps + contract,
                };
            }
            case "AwaitingHandoverConfirmation":
                return { tone: "act", title: "Kiểm tra biên bản giao xe", text: "Xem ảnh, số km và mức xăng. Đồng ý thì chuyến bắt đầu; thấy sai thì báo chủ xe sửa trước khi đồng ý.", actions: actionButton("confirm-handover", "Tôi đồng ý biên bản", "", "btn-next") + jumpButton("inspectionList", "Xem biên bản") };
            case "InProgress":
                if (due > 0 && !(b.transactions || []).some((t) => t.kind === "Rental" && t.status === "PendingConfirmation"))
                    return { tone: "act", title: `Còn ${Market.money(due)} tiền thuê chưa trả`, text: `Thường là phần gia hạn chủ xe vừa duyệt. Chuyển khoản trước giờ trả xe ${Market.date(b.endDate)} để chủ xe được quyết toán đúng hạn.`, actions: actionButton("pay-full", `Chuyển khoản ${Market.money(due)}`, "", "btn-next") + jumpButton("extensionPanel", "Xin gia hạn thêm") };
                return { tone: "ok", title: `Đang thuê · trả xe lúc ${Market.date(b.endDate)}`, text: `Trả tại ${place}. Cần thêm thời gian thì xin gia hạn trước giờ trả.`, actions: jumpButton("extensionPanel", "Xin gia hạn", "btn-next") + `<a class="trip-next-link" href="./tracker.html?bookingId=${b.id}">Chia sẻ GPS</a>` };
            case "AwaitingReturnConfirmation":
                return { tone: "act", title: "Kiểm tra biên bản trả xe", text: `${extraDue > 0 ? `Có phụ phí ${Market.money(extraDue)}. ` : ""}Đồng ý biên bản để kết thúc chuyến; sau 24 giờ hệ thống tự xác nhận.`, actions: actionButton("confirm-return", "Tôi đồng ý biên bản", "", "btn-next") + jumpButton("inspectionList", "Xem biên bản") };
            case "Completed":
                if (due > 0 && !(b.transactions || []).some((t) => t.kind === "Rental" && t.status === "PendingConfirmation"))
                    return { tone: "act", title: `Còn ${Market.money(due)} tiền thuê chưa trả`, text: `Chuyến đã kết thúc nhưng còn thiếu tiền thuê (thường là phần gia hạn).${extraDue > 0 ? ` Sau đó thanh toán thêm phụ phí ${Market.money(extraDue)}.` : ""}`, actions: actionButton("pay-full", `Chuyển khoản ${Market.money(due)}`, "", "btn-next") };
                if (extraDue > 0 && !(b.transactions || []).some((t) => t.kind === "ExtraFee" && t.status === "PendingConfirmation"))
                    return { tone: "act", title: `Thanh toán phụ phí ${Market.money(extraDue)}`, text: "Theo biên bản trả xe bạn đã đồng ý.", actions: actionButton("pay-extra", "Thanh toán phụ phí", "", "btn-next") };
                return { tone: "done", title: "Chuyến đã hoàn tất", text: "Cảm ơn bạn đã thuê xe. Đánh giá giúp người thuê sau chọn xe tốt hơn.", actions: actionButton("review-car", "Đánh giá chuyến đi", "", "btn-next") + (b.carId ? `<a class="trip-next-link" href="./car-details.html?carId=${b.carId}">Thuê lại xe này</a>` : "") };
        }
    }
    if (host || staff) {
        const extension = b.changeRequests.find((c) => c.status === "Pending");
        if (extension && (host || admin))
            return { tone: "act", title: `Khách xin gia hạn đến ${Market.date(extension.newEndDate)}`, text: `Thêm ${Market.money(extension.additionalPrice)}.`, actions: actionButton("approve-extension", "Đồng ý gia hạn", "", "btn-next") + actionButton("reject-extension", "Từ chối") };
        const canInspect = host || staff;
        switch (b.status) {
            case "Pending":
                return host || admin
                    ? { tone: "act", title: "Khách đang chờ bạn nhận đơn", text: `Trả lời trước ${hold}; quá hạn đơn tự hủy. ${escapeText(b.customer?.fullName || "Khách")} thuê ${tripDays(b)} ngày, ${Market.money(b.totalPrice)}.`, actions: actionButton("accept", "Nhận đơn", "", "btn-next") + actionButton("decline", "Từ chối") }
                    : { tone: "wait", title: "Chờ chủ xe nhận đơn", text: `Hạn trả lời ${hold}.` };
            case "AwaitingDeposit":
                return { tone: "wait", title: "Chờ khách thanh toán", text: `Hạn thanh toán ${hold}. Tiền về là chuyến tự xác nhận, bạn sẽ nhận thông báo.`, actions: call(b.customer) };
            case "Confirmed": {
                const deposit = ["None", "Platform"].includes(method) ? "" : ` Nhận cọc: ${escapeText(DEPOSIT_LABELS[method] || method)}${method === "CashAtPickup" && Number(b.securityDepositRequired) ? ` ${Market.money(b.securityDepositRequired)}` : ""}.`;
                return { tone: "act", title: `Giao xe lúc ${Market.date(b.startDate)}`, text: `${due > 0 ? `Khách còn thiếu ${Market.money(due)}: thu tiền mặt khi giao hoặc chờ khách chuyển khoản.` : "Khách đã thanh toán đủ."}${deposit} Kiểm tra xe cùng khách rồi lập biên bản.`, actions: (canInspect ? jumpButton("inspectionPanel", "Lập biên bản giao xe", "btn-next") : "") + call(b.customer) };
            }
            case "AwaitingHandoverConfirmation":
                return { tone: "wait", title: "Chờ khách xác nhận biên bản giao xe", text: "Khách đồng ý là chuyến bắt đầu. Sai sót thì sửa biên bản trước khi khách xác nhận.", actions: (canInspect && report("handover") ? jumpButton("inspectionPanel", "Sửa biên bản") : "") + call(b.customer) };
            case "InProgress":
                return { tone: "ok", title: `Khách trả xe lúc ${Market.date(b.endDate)}`, text: "Khi nhận lại xe, kiểm tra cùng khách rồi lập biên bản trả xe.", actions: (canInspect ? jumpButton("inspectionPanel", "Lập biên bản trả xe", "btn-next") : "") + `<a class="trip-next-link" href="./tracking.html?bookingId=${b.id}">Xem vị trí xe</a>` + call(b.customer) };
            case "AwaitingReturnConfirmation":
                return { tone: "wait", title: "Chờ khách xác nhận biên bản trả xe", text: "Sau 24 giờ khách không phản hồi, hệ thống tự xác nhận.", actions: canInspect ? jumpButton("inspectionPanel", "Sửa biên bản") : "" };
            case "Completed":
                if (due > 0 || extraDue > 0)
                    return { tone: "wait", title: `Khách còn nợ ${Market.money(due + extraDue)}`, text: "Sàn chỉ quyết toán cho chủ xe khi khách trả đủ. Khách đã được nhắc trên trang chuyến; bạn có thể gọi nhắc thêm.", actions: call(b.customer) };
                return { tone: "done", title: "Chuyến đã hoàn tất", text: admin ? "Kiểm tra quyết toán cho chủ xe ở mục Thao tác khác." : host ? "Tiền thuê sẽ được quyết toán theo kỳ ở mục Thu nhập." : "Không còn việc cần làm.", actions: host ? '<a class="trip-next-link" href="./host-payouts.html">Xem thu nhập</a>' : "" };
        }
    }
    return null;
}
function renderNext(step) {
    const box = document.getElementById("tripNext");
    if (!box) return;
    box.hidden = !step;
    if (!step) return;
    box.className = `trip-next trip-next--${step.tone}`;
    box.innerHTML = `<div class="trip-next-body"><p class="trip-next-kicker">Bước tiếp theo</p><h2 id="tripNextTitle">${step.title}</h2><p class="trip-next-text">${step.text}</p></div>${step.actions ? `<div class="trip-next-actions">${step.actions}</div>` : ""}`;
}
async function loadTrip() {
    if (!tripId) throw new Error("Thiếu mã chuyến");
    const [detail, settings] = await Promise.all([
        Market.api(`/rental-bookings/${tripId}`),
        Market.api("/public-settings"),
    ]);
    const b = detail.booking;
    currentTrip = b;
    publicSettings = settings;
    const me = Market.user();
    const customer = me?.id === b.userId;
    const host = me?.id === b.hostUserId;
    const admin = me?.role === "Admin";
    const carName = `${escapeText(b.car.brand)} ${escapeText(b.car.model)}`;
    const tone = statusTone(b.status);
    document.title = `Chuyến #${b.id} · ${b.car.brand} ${b.car.model} - Rental Cars`;
    document.getElementById("tripHead").innerHTML = `<p class="eyebrow">Chuyến #${b.id}${customer ? " · Chuyến của tôi" : host ? " · Đơn của xe bạn" : ""}</p>
        <h1>${carName}</h1><span class="trip-status trip-status--${tone}">${escapeText(Market.status(b.status))}</span>`;
    renderSteps(b);
    renderNext(nextStep(b, { customer, host, admin, staff: Market.staff(), detail }));
    const days = tripDays(b);
    const image = safeImageUrl(b.car.imageUrl) || "./images/car-placeholder.svg";
    summary.innerHTML = `<section class="market-panel trip-car">
        <img class="trip-car-photo" src="${image}" alt="${carName}" width="320" height="200" onerror="this.src='./images/car-placeholder.svg'">
        <div class="trip-car-body">
            <div class="trip-dates">
                <div><span>Nhận xe</span><strong>${Market.date(b.startDate)}</strong></div>
                <div class="trip-dates-arrow" aria-hidden="true">→</div>
                <div><span>Trả xe</span><strong>${Market.date(b.endDate)}</strong></div>
            </div>
            <dl class="trip-facts">
                <div><dt>Thời gian</dt><dd>${days} ngày</dd></div>
                <div><dt>Hình thức</dt><dd>${b.pickupMethod === "Delivery" ? "Giao xe tận nơi" : "Nhận tại điểm của chủ xe"}</dd></div>
                <div><dt>Thanh toán</dt><dd>${b.paymentPlan === "Full" ? "Trả hết qua sàn" : "Trả trước, phần còn lại trả sau"}${b.instantBooked ? ' · <span class="trip-chip trip-chip--ok">Đặt nhanh</span>' : ""}</dd></div>
                <div><dt>Đặt cọc</dt><dd>${escapeText(depositState(b))}${b.securityNote ? `<small class="trip-muted"> · ${escapeText(b.securityNote)}</small>` : ""}</dd></div>
                <div class="trip-facts-wide"><dt>Nơi nhận</dt><dd>${escapeText(b.deliveryAddress || b.car.rentalLocation)}</dd></div>
                ${host || admin ? `<div class="trip-facts-wide"><dt>Khách thuê</dt><dd>${escapeText(b.customer.fullName)} · <a href="tel:${escapeText(b.customer.phoneNumber)}">${escapeText(b.customer.phoneNumber)}</a></dd></div>` : ""}
            </dl>
        </div>
    </section>`;
    // Cột phải: số tiền và lối tắt luôn trong tầm mắt.
    const due = Number(b.rentalDue) || 0;
    const links = [
        b.contractId ? actionButton("contract", "Hợp đồng · in / lưu PDF", "", "secondary") : "",
        trackingLinks(b, customer || host),
        `<a class="trip-link" href="./support.html?bookingId=${b.id}">Hỗ trợ / khiếu nại</a>`,
    ].join("");
    document.getElementById("tripAside").innerHTML = `<section class="market-panel trip-sum">
        <p class="trip-sum-label">Tổng tiền thuê</p>
        <p class="trip-sum-total">${Market.money(b.totalPrice)}</p>
        <dl class="trip-money">
            ${moneyRow("Đã trả tiền thuê", Market.money(b.rentalPaid))}
            ${moneyRow("Còn thiếu", Market.money(due), due > 0 ? " is-due" : "")}
            ${moneyRow("Giữ chỗ cần có", Market.money(b.depositRequired))}
            ${b.depositMethod === "Platform" ? moneyRow("Tiền bảo đảm", `${Market.money(b.securityPaid)} / ${Market.money(b.securityDepositRequired)}`) : moneyRow("Đặt cọc", b.depositMethod === "None" ? "Không cần" : b.depositMethod === "Motorbike" ? "Xe máy + giấy tờ" : Market.money(b.securityDepositRequired))}
            ${Number(b.hostCash) ? moneyRow("Chủ xe thu trực tiếp", Market.money(b.hostCash)) : ""}
            ${moneyRow("Phí phát sinh", `${Market.money(b.extraFees)} · đã trả ${Market.money(b.extraPaid)}`)}
            ${host || admin ? moneyRow("Hoa hồng sàn", Market.money(b.commissionAmount)) : ""}
        </dl>
        ${b.holdExpiresAt && ["Pending", "AwaitingDeposit"].includes(b.status) ? `<p class="trip-hold">Giữ chỗ đến <strong>${Market.date(b.holdExpiresAt)}</strong></p>` : ""}
        <div class="trip-links">${links}</div>
        ${detail.refundAccount?.refundBankAccount ? `<p class="trip-refund"><span>Tài khoản nhận hoàn</span>${escapeText(detail.refundAccount.refundBankName)} · ${escapeText(detail.refundAccount.refundBankAccount)} · ${escapeText(detail.refundAccount.refundAccountHolder)}${customer ? ` <button type="button" class="trip-inline-edit" data-action="refund-account" data-id="">Sửa</button>` : ""}</p>` : ""}
    </section>`;
    let buttons = "";
    if (["Pending", "AwaitingDeposit", "Confirmed"].includes(b.status))
        buttons += actionButton("cancel", "Gửi yêu cầu hủy chuyến");
    if (host && ["Confirmed", "AwaitingDeposit"].includes(b.status))
        buttons += actionButton("no-show", "Báo khách chưa đến nhận");
    if (Market.staff() && b.status === "Completed")
        buttons += actionButton("release-security", "Tạo khoản hoàn bảo đảm");
    if (admin && ["Completed", "Cancelled"].includes(b.status))
        buttons +=
            actionButton("payout", "Tạo quyết toán chủ xe") +
            actionButton("payout-paid", "Xác nhận đã chi cho chủ xe") +
            actionButton("payout-destination", "Cập nhật nơi nhận khoản chưa chi");
    const refundDeclared = !!detail.refundAccount?.refundBankAccount;
    if (customer && !refundDeclared) buttons += actionButton("refund-account", "Khai báo tài khoản nhận hoàn tiền");
    if (host && b.status === "Completed") buttons += actionButton("early-refund", "Đề xuất hoàn khi trả sớm");
    let forms = "";
    if (customer && ["Confirmed", "InProgress"].includes(b.status))
        forms += `<details class="trip-form-wrap" id="extensionPanel"><summary><span>Xin gia hạn</span><small>Xem giá trước khi gửi, chủ xe duyệt</small></summary><form id="extensionForm" class="market-form trip-form"><div class="market-grid"><label>Giờ trả mới<input name="newEndDate" type="datetime-local" required></label><label>Lý do<input name="reason" maxlength="1000" required></label></div><button>Xem giá &amp; gửi yêu cầu gia hạn</button></form></details>`;
    // Chủ xe, admin hoặc nhân viên của sàn (khi giao/nhận xe thay chủ xe) đều lập được biên bản.
    const isHandover = ["Confirmed", "AwaitingHandoverConfirmation"].includes(b.status);
    if (
        (host || Market.staff()) &&
        ["Confirmed", "InProgress", "AwaitingHandoverConfirmation", "AwaitingReturnConfirmation"].includes(
            b.status,
        )
    )
        forms += TripChecklist.form(b, { isHandover, moneyChecks: inspectionChecks(b, host) });
    tripActions.innerHTML =
        buttons || forms
            ? `<section class="market-panel trip-todo">${forms}${buttons ? `<h2 class="trip-more-title">Thao tác khác</h2><div class="market-actions trip-more">${buttons}</div>` : ""}</section>`
            : "";
    const checklist = document.getElementById("inspectionForm");
    if (checklist?.dataset.checklist) TripChecklist.refreshCounts(checklist);
    // Không tự cập nhật Paid khi khách bấm báo đã chuyển tiền.
    document.getElementById("transactionList").innerHTML =
        `<p class="trip-bank"><span>Chuyển khoản tới</span><strong>${escapeText(settings.bank.name)} · ${escapeText(settings.bank.account)}</strong> · ${escapeText(settings.bank.holder)}</p>` +
        (b.transactions
            .map(
                (t) => `<article class="trip-tx">
        <div class="trip-tx-head"><strong>${escapeText(Market.status(t.kind))} · ${Market.money(t.amount)}</strong><span class="trip-chip trip-chip--${t.status === "Paid" ? "done" : ["Voided", "Rejected"].includes(t.status) ? "danger" : "wait"}">${escapeText(Market.status(t.status))}</span></div>
        <p>#${t.id} · Dự kiến ${Market.money(t.expectedAmount || t.amount)} · Nội dung chuyển <strong>${escapeText(t.transferContent)}</strong></p>
        ${t.note || t.bankReference ? `<p class="trip-muted">${t.note ? `Ghi chú: ${escapeText(t.note)}` : ""}${t.note && t.bankReference ? " · " : ""}${t.bankReference ? `Mã ngân hàng: ${escapeText(t.bankReference)}` : ""}</p>` : ""}
        <div class="market-actions">
        ${customer && t.status === "PendingTransfer" ? actionButton("show-qr", "Xem mã QR chuyển khoản", t.id, "primary") + actionButton("transferred", "Tôi đã chuyển tiền", t.id) : ""}
        ${Market.staff() && t.status === "PendingConfirmation" ? actionButton("confirm-payment", "Xác nhận đã nhận tiền", t.id, "primary") + actionButton("reject-payment", "Chưa nhận / từ chối", t.id) : ""}
        ${Market.staff() && t.status === "PendingRefund" ? actionButton("refund", "Xác nhận đã hoàn tiền", t.id, "primary") : ""}</div></article>`,
            )
            .join("") || `<p class="trip-empty">Chưa có giao dịch nào.</p>`);
    const requests =
        b.cancellations
            .map(
                (c) =>
                    `<div class="trip-request"><p><strong>Yêu cầu hủy #${c.id}</strong> · ${escapeText(Market.status(c.status))}</p><p class="trip-muted">${escapeText(c.reason)} · Phí ${Market.money(c.fee)} · Hoàn ${Market.money(c.refundAmount)}</p>${Market.staff() && c.status === "Pending" ? `<div class="market-actions">${actionButton("approve-cancel", "Duyệt hủy", "", "primary") + actionButton("reject-cancel", "Từ chối hủy")}</div>` : ""}</div>`,
            )
            .join("") +
        b.changeRequests
            .map(
                (c) =>
                    `<div class="trip-request"><p><strong>Gia hạn đến ${Market.date(c.newEndDate)}</strong> · ${escapeText(Market.status(c.status))}</p><p class="trip-muted">Thêm ${Market.money(c.additionalPrice)}</p>${(host || admin) && c.status === "Pending" ? `<div class="market-actions">${actionButton("approve-extension", "Duyệt gia hạn", "", "primary") + actionButton("reject-extension", "Từ chối gia hạn")}</div>` : ""}</div>`,
            )
            .join("") +
        (b.earlyReturnRefunds || [])
            .map(
                (r) =>
                    `<div class="trip-request"><p><strong>Hoàn khi trả sớm: ${Market.money(r.amount)}</strong> · ${escapeText(Market.status(r.status))}</p><p class="trip-muted">${escapeText(r.reason)}</p>${customer && r.status === "PendingCustomer" ? `<div class="market-actions">${actionButton("accept-early-refund", "Đồng ý khoản hoàn", "", "primary") + actionButton("reject-early-refund", "Chưa đồng ý")}</div>` : ""}</div>`,
            )
            .join("");
    document.getElementById("requestList").innerHTML = requests;
    document.getElementById("timeline").innerHTML =
        [...b.timeline]
            .sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt))
            .map((e) => `<li><time>${Market.date(e.createdAt)}</time><span>${escapeText(e.description)}</span></li>`)
            .join("") || `<li><span class="trip-muted">Chưa có hoạt động.</span></li>`;
    const inspections = [
        ["handover", b.handover, "Nhận xe"],
        ["return", b.returnReport, "Trả xe"],
    ];
    document.getElementById("inspectionList").innerHTML =
        inspections
            .filter(([, report]) => report)
            .map(
                ([kind, report, title]) =>
                    `<article class="trip-report"><div class="trip-tx-head"><h3>Biên bản ${title.toLowerCase()}</h3><span class="trip-chip trip-chip--${report.customerConfirmedAt ? "done" : "wait"}">${report.customerConfirmedAt ? "Khách đã xác nhận" : "Chờ khách xác nhận"}</span></div><dl class="trip-facts"><div><dt>Đồng hồ</dt><dd>${Number(report.odometer).toLocaleString("vi-VN")} km</dd></div><div><dt>Xăng / pin</dt><dd>${report.fuelPercent}%</dd></div><div class="trip-facts-wide"><dt>Tình trạng</dt><dd>${escapeText(report.carCondition)}</dd></div></dl>${kind === "return" ? `<p class="trip-muted">Vượt ${report.extraKilometers || 0} km · ${Market.money(report.extraKmFee)} · Phí trễ ${Market.money(report.lateFee)} · Hư hỏng ${Market.money(report.damageFee)}</p>` : ""}${[report.accessories ? `Phụ kiện: ${escapeText(report.accessories)}` : "", report.note ? `Ghi chú: ${escapeText(report.note)}` : ""].filter(Boolean).map((line) => `<p class="trip-muted">${line}</p>`).join("")}<div class="market-photos">${JSON.parse(
                        report.photoUrlsJson || "[]",
                    )
                        .map((url) => `<img data-inspection-image="${escapeText(url)}" alt="Ảnh biên bản">`)
                        .join(
                            "",
                        )}</div>${customer && !report.customerConfirmedAt ? `<div class="market-actions">${actionButton(`confirm-${kind}`, "Tôi đồng ý biên bản", "", "primary")}</div>` : ""}</article>`,
            )
            .join("") || `<p class="trip-empty">Chưa có biên bản nhận / trả xe.</p>`;
    for (const image of document.querySelectorAll("[data-inspection-image]")) {
        const response = await fetch(
            `${API_BASE_URL}/booking-documents/${tripId}/image?source=${encodeURIComponent(image.dataset.inspectionImage)}`,
            { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } },
        );
        if (response.ok) {
            image.src = URL.createObjectURL(await response.blob());
            image.dataset.objectUrl = image.src;
        }
    }
}
// Event delegation giữ mã xử lý ngoài HTML, tránh chèn dữ liệu vào inline onclick.
document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    const id = Number(button.dataset.id);
    Market.run(async () => {
        button.disabled = true;
        try {
            const shouldRefresh = await TripFeatureActions.run(action, id, currentTrip, { settings: publicSettings });
            if (!shouldRefresh) return;
            Market.message("Đã cập nhật");
            await loadTrip();
        } finally {
            button.disabled = false;
        }
    });
});
// Nút "nhảy tới": mở khung gập (details) nếu cần rồi cuộn tới, nháy viền để mắt bắt kịp.
document.addEventListener("click", (event) => {
    const jump = event.target.closest("[data-jump]");
    if (!jump) return;
    const target = document.getElementById(jump.dataset.jump);
    if (!target) return;
    if (target.tagName === "DETAILS") target.open = true;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    target.classList.remove("is-flash");
    void target.offsetWidth;
    target.classList.add("is-flash");
    target.querySelector("input:not([type=hidden]):not([type=radio]), summary, button")?.focus({ preventScroll: true });
});
// Đổi loại khoản thì điền sẵn đúng số tiền còn thiếu của loại đó.
document.addEventListener("change", (event) => {
    if (event.target.matches('#transactionForm select[name="kind"]'))
        event.target.form.amount.value = event.target.selectedOptions[0]?.dataset.amount || "";
});
registerTripForms(() => ({ bookingId: tripId, booking: currentTrip }), loadTrip);
Market.run(loadTrip);
