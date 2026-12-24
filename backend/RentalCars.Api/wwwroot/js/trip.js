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
// "2 ngày 3 giờ": đủ 24 giờ là một ngày, phần lẻ ghi theo giờ.
function tripSpan(b) {
    const hours = Math.max(0, Math.ceil((toVietnamDate(b.endDate) - toVietnamDate(b.startDate)) / 3600000));
    return [Math.floor(hours / 24) ? `${Math.floor(hours / 24)} ngày` : "", hours % 24 ? `${hours % 24} giờ` : ""].filter(Boolean).join(" ") || "0 giờ";
}
// Đường tới nơi nhận xe: ưu tiên toạ độ đã ghim, không có thì tìm theo địa chỉ. Trước khi xác nhận chỉ biết khu vực nên không dẫn đường.
function mapsLink(b, label = "Chỉ đường") {
    if (!b.contactVisible) return "";
    const point = b.pickupMethod === "Delivery" ? [b.deliveryLat, b.deliveryLng] : [b.car.lat, b.car.lng];
    const query = point[0] != null && point[1] != null ? point.join(",") : b.deliveryAddress || b.car.rentalLocation;
    return query ? `<a class="trip-next-link" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}" target="_blank" rel="noopener">${label}</a>` : "";
}
// Người ở phía bên kia của chuyến: tên, số điện thoại (khi đã được xem) và nút nhắn tin.
function personCard(role, name, phone, { visible, link = "", chat = "Nhắn tin" } = {}) {
    const title = link ? `<a href="${link}">${escapeText(name)}</a>` : escapeText(name);
    return `<div class="trip-person"><span class="trip-person-avatar" aria-hidden="true">${escapeText((name || "?").trim().split(/\s+/).pop().charAt(0).toUpperCase())}</span>
        <div><small>${role}</small><strong>${title}</strong>${visible ? "" : "<span>Số điện thoại hiện khi chuyến được xác nhận</span>"}</div>
        <div class="trip-person-actions">${visible && phone ? `<a href="tel:${escapeText(phone)}">${escapeText(phone)}</a>` : ""}${jumpButton("tin-nhan", chat)}</div></div>`;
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
        const choices = [
            ["pay-deposit", `Trả trước ${Market.money(Number(b.depositRequired) - paid)} để giữ xe`],
            ["pay-full", `Trả hết ${Market.money(due)}`],
        ];
        if (b.paymentPlan === "Full") choices.reverse();
        html += choices.map(([action, label], index) => actionButton(action, label, "", index ? "btn-pay-alt" : "btn-pay")).join("");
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
// Biên bản giao xe chỉ mở trước giờ nhận một khoảng (RentalPolicy.HandoverOpenHours); trả về giờ mở nếu chưa tới.
function handoverOpensAt(b) {
    if (b.status !== "Confirmed") return null;
    const hours = Number(publicSettings?.policy?.handoverOpenHours ?? 6);
    const opens = new Date(toVietnamDate(b.startDate).getTime() - hours * 3600000);
    return opens > new Date() ? opens : null;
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
    const refund = tx("PendingRefund");
    if (customer && refund && ["Cancelled", "Expired"].includes(b.status))
        return detail.refundAccount?.refundBankAccount
            ? { tone: "wait", title: `Chờ nhận lại ${Market.money(refund.amount)}`, text: `Sàn chuyển vào ${escapeText(detail.refundAccount.refundBankName)} ${escapeText(detail.refundAccount.refundBankAccount)} và báo bạn khi xong.` }
            : { tone: "act", title: `Cho sàn biết nơi nhận ${Market.money(refund.amount)}`, text: "Chuyến đã hủy và bạn được hoàn tiền. Nhập số tài khoản để sàn chuyển lại.", actions: actionButton("refund-account", "Nhập tài khoản nhận hoàn", "", "btn-next") };
    const report = (kind) => (kind === "handover" ? b.handover : b.returnReport);
    const contract = b.contractId ? actionButton("contract", "Xem hợp đồng") : "";
    const maps = mapsLink(b);
    const call = (person) => (person?.phoneNumber ? `<a class="trip-next-link" href="tel:${escapeText(person.phoneNumber)}">Gọi ${escapeText(person.fullName || "")}</a>` : "");
    // Đã qua giờ nhận / trả xe mà chuyến chưa sang bước sau: nói rõ là trễ thay vì vẫn hẹn giờ cũ như chưa tới.
    const late = Market.late(b);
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
    // Đã có yêu cầu hủy chờ sàn: khách và chủ xe chỉ còn chờ, không nhắc lại giờ hẹn cũ hay mời hủy thêm lần nữa.
    const cancelPending = b.cancellations.find((c) => c.status === "Pending");
    if (cancelPending && (customer || host)) {
        const noShow = cancelPending.category === "NoShow";
        const who = cancelPending.requestedByUserId === Market.user()?.id ? "Bạn đã" : customer ? "Chủ xe đã" : "Khách đã";
        return {
            tone: "wait",
            title: noShow ? "Sàn đang xác minh việc khách chưa đến nhận xe" : "Yêu cầu hủy đang chờ sàn duyệt",
            text: `${who} ${noShow ? "báo khách chưa đến nhận xe" : "gửi yêu cầu hủy chuyến"}. Sàn xem lý do rồi báo kết quả, kèm số tiền hoàn nếu có, trên chuông thông báo.`,
            actions: jumpButton("requestList", "Xem yêu cầu", "btn-next"),
        };
    }
    if (customer) {
        const early = (b.earlyReturnRefunds || []).find((r) => r.status === "PendingCustomer");
        if (early)
            return { tone: "act", title: `Chủ xe đề xuất hoàn ${Market.money(early.amount)}`, text: escapeText(early.reason), actions: actionButton("accept-early-refund", "Đồng ý khoản hoàn", "", "btn-next") + actionButton("reject-early-refund", "Chưa đồng ý") };
        if (late?.kind === "pickup")
            return { tone: "act", title: `Đã quá giờ nhận xe ${late.span}`, text: `Hẹn nhận lúc ${Market.date(b.startDate)} nhưng chủ xe chưa lập biên bản giao xe. Đã nhận xe rồi thì nhắc chủ xe lập biên bản; chưa nhận thì nhờ sàn liên hệ chủ xe, hoặc hủy chuyến ở nút Thay đổi chuyến.`, actions: `<a class="btn-next" href="./support.html?bookingId=${b.id}">Nhờ sàn hỗ trợ</a>` + maps };
        if (late?.kind === "return")
            return { tone: "act", title: `Đã quá giờ trả xe ${late.span}`, text: `Hẹn trả lúc ${Market.date(b.endDate)} tại ${place}. Hãy trả xe ngay.${Number(b.lateCharge?.amount) ? ` Phí trễ tạm tính ${Market.money(b.lateCharge.amount)}.` : ""} Đã qua giờ trả nên không gửi gia hạn được nữa, cần giữ xe thêm thì nhờ sàn hỗ trợ.${due > 0 ? ` Còn ${Market.money(due)} tiền thuê chưa trả.` : ""}`, actions: `<a class="btn-next" href="./support.html?bookingId=${b.id}">Nhờ sàn hỗ trợ</a>` + (due > 0 ? actionButton("pay-full", `Chuyển khoản ${Market.money(due)}`) : "") + maps };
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
                    return { tone: "act", title: `Còn ${Market.money(due)} tiền thuê chưa trả`, text: `Thường là phần gia hạn chủ xe vừa duyệt. Chuyển khoản trước giờ trả xe ${Market.date(b.endDate)} để chủ xe nhận tiền đúng hạn.`, actions: actionButton("pay-full", `Chuyển khoản ${Market.money(due)}`, "", "btn-next") + jumpButton("extensionPanel", "Xin gia hạn thêm") };
                return { tone: "ok", title: `Đang thuê · trả xe lúc ${Market.date(b.endDate)}`, text: `Trả tại ${place}. Cần thêm thời gian thì xin gia hạn trước giờ trả.`, actions: jumpButton("extensionPanel", "Xin gia hạn", "btn-next") + `<a class="trip-next-link" href="./tracker.html?bookingId=${b.id}">Chia sẻ GPS</a>` };
            case "AwaitingReturnConfirmation":
                return { tone: "act", title: "Kiểm tra biên bản trả xe", text: `${extraDue > 0 ? `Có phụ phí ${Market.money(extraDue)}. ` : ""}Đồng ý biên bản để kết thúc chuyến; sau 24 giờ hệ thống tự xác nhận.`, actions: actionButton("confirm-return", "Tôi đồng ý biên bản", "", "btn-next") + jumpButton("inspectionList", "Xem biên bản") };
            case "Completed":
                if (due > 0 && !(b.transactions || []).some((t) => t.kind === "Rental" && t.status === "PendingConfirmation"))
                    return { tone: "act", title: `Còn ${Market.money(due)} tiền thuê chưa trả`, text: `Chuyến đã kết thúc nhưng còn thiếu tiền thuê (thường là phần gia hạn).${extraDue > 0 ? ` Sau đó thanh toán thêm phụ phí ${Market.money(extraDue)}.` : ""}`, actions: actionButton("pay-full", `Chuyển khoản ${Market.money(due)}`, "", "btn-next") };
                if (extraDue > 0 && !(b.transactions || []).some((t) => t.kind === "ExtraFee" && t.status === "PendingConfirmation"))
                    return { tone: "act", title: `Thanh toán phụ phí ${Market.money(extraDue)}`, text: "Theo biên bản trả xe bạn đã đồng ý.", actions: actionButton("pay-extra", "Thanh toán phụ phí", "", "btn-next") };
                return { tone: "done", title: "Chuyến đã hoàn tất", text: detail.reviewed ? "Cảm ơn bạn đã thuê xe và gửi đánh giá." : "Cảm ơn bạn đã thuê xe. Đánh giá giúp người thuê sau chọn xe tốt hơn.", actions: (detail.reviewed ? "" : actionButton("review-car", "Đánh giá chuyến đi", "", "btn-next")) + (b.carId ? `<a class="trip-next-link" href="./car-details.html?carId=${b.carId}">Thuê lại xe này</a>` : "") };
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
                    ? { tone: "act", title: "Khách đang chờ bạn nhận đơn", text: `Trả lời trước ${hold}; quá hạn đơn tự hủy. ${escapeText(b.customer?.fullName || "Khách")} thuê ${tripSpan(b)}, ${Market.money(b.totalPrice)}.`, actions: actionButton("accept", "Nhận đơn", "", "btn-next") + actionButton("decline", "Từ chối") }
                    : { tone: "wait", title: "Chờ chủ xe nhận đơn", text: `Hạn trả lời ${hold}.` };
            case "AwaitingDeposit":
                return { tone: "wait", title: "Chờ khách thanh toán", text: `Hạn thanh toán ${hold}. Tiền về là chuyến tự xác nhận, bạn sẽ nhận thông báo.`, actions: call(b.customer) };
            case "Confirmed": {
                if (late)
                    return { tone: "act", title: `Đã quá giờ giao xe ${late.span}`, text: `Hẹn giao lúc ${Market.date(b.startDate)}. Đã giao xe thì lập biên bản giao xe ngay để chuyến bắt đầu.${host ? " Khách không đến thì báo ở nút Thao tác khác; sàn đối chiếu rồi mới hủy." : " Gọi chủ xe và khách để xác minh."}`, actions: (canInspect ? jumpButton("inspectionPanel", "Lập biên bản giao xe", "btn-next") : "") + call(b.customer) };
                if (b.customer?.licenseStatus !== "Approved")
                    return { tone: "wait", title: `Giao xe lúc ${Market.date(b.startDate)}`, text: `GPLX của khách ${b.customer?.licenseStatus === "Pending" ? "đang chờ duyệt" : "chưa đạt"}. Duyệt xong mới lập được biên bản giao xe.`, actions: (host ? "" : '<a class="btn-next" href="./admin-driver-license.html">Mở trang duyệt GPLX</a>') + call(b.customer) };
                const deposit = ["None", "Platform"].includes(method) ? "" : ` Nhận cọc: ${escapeText(DEPOSIT_LABELS[method] || method)}${method === "CashAtPickup" && Number(b.securityDepositRequired) ? ` ${Market.money(b.securityDepositRequired)}` : ""}.`;
                return { tone: "act", title: `Giao xe lúc ${Market.date(b.startDate)}`, text: `${due > 0 ? `Khách còn thiếu ${Market.money(due)}: thu tiền mặt khi giao hoặc chờ khách chuyển khoản.` : "Khách đã thanh toán đủ."}${deposit} Kiểm tra xe cùng khách rồi lập biên bản.`, actions: (canInspect ? (handoverOpensAt(b) ? `<span class="trip-next-note">Biên bản mở lúc ${Market.date(handoverOpensAt(b))}</span>` : jumpButton("inspectionPanel", "Lập biên bản giao xe", "btn-next")) : "") + call(b.customer) };
            }
            case "AwaitingHandoverConfirmation":
                return { tone: "wait", title: "Chờ khách xác nhận biên bản giao xe", text: "Khách đồng ý là chuyến bắt đầu. Sai sót thì sửa biên bản trước khi khách xác nhận.", actions: (canInspect && report("handover") ? jumpButton("inspectionPanel", "Sửa biên bản") : "") + call(b.customer) };
            case "InProgress":
                if (late)
                    return { tone: "act", title: `Khách trả xe trễ ${late.span}`, text: `Hẹn trả lúc ${Market.date(b.endDate)}. Gọi khách hỏi giờ trả; khi nhận lại xe, lập biên bản trả xe.${Number(b.lateCharge?.amount) ? ` Phí trễ tạm tính ${Market.money(b.lateCharge.amount)}, đã điền sẵn trong biên bản.` : ""}`, actions: (canInspect ? jumpButton("inspectionPanel", "Lập biên bản trả xe", "btn-next") : "") + `<a class="trip-next-link" href="./tracking.html?bookingId=${b.id}">Xem vị trí xe</a>` + call(b.customer) };
                return { tone: "ok", title: `Khách trả xe lúc ${Market.date(b.endDate)}`, text: "Khi nhận lại xe, kiểm tra cùng khách rồi lập biên bản trả xe.", actions: (canInspect ? jumpButton("inspectionPanel", "Lập biên bản trả xe", "btn-next") : "") + `<a class="trip-next-link" href="./tracking.html?bookingId=${b.id}">Xem vị trí xe</a>` + call(b.customer) };
            case "AwaitingReturnConfirmation":
                return { tone: "wait", title: "Chờ khách xác nhận biên bản trả xe", text: "Sau 24 giờ khách không phản hồi, hệ thống tự xác nhận.", actions: canInspect ? jumpButton("inspectionPanel", "Sửa biên bản") : "" };
            case "Completed":
                if (due > 0 || extraDue > 0)
                    return { tone: "wait", title: `Khách còn nợ ${Market.money(due + extraDue)}`, text: "Sàn chỉ chi tiền cho chủ xe khi khách trả đủ. Khách đã được nhắc trên trang chuyến; bạn có thể gọi nhắc thêm.", actions: call(b.customer) };
                if (admin && !detail.payout && due <= 0 && extraDue <= 0)
                    return { tone: "act", title: "Tạo khoản chi cho chủ xe", text: "Khách đã trả đủ. Tạo khoản chi để ghi nhận số tiền sàn phải chuyển cho chủ xe (đã trừ hoa hồng).", actions: actionButton("payout", "Tạo khoản chi", "", "btn-next") };
                if (admin && detail.payout?.status === "Pending")
                    return { tone: "act", title: `Chi ${Market.money(detail.payout.amount)} cho chủ xe`, text: `Khoản chi đã tạo: ${Market.money(detail.payout.grossRental)} trừ hoa hồng ${Market.money(detail.payout.commission)}. Chuyển khoản cho chủ xe rồi xác nhận kèm mã giao dịch ngân hàng.`, actions: actionButton("payout-paid", "Xác nhận đã chi", "", "btn-next") };
                if (detail.payout?.status === "Paid")
                    return { tone: "done", title: "Chuyến đã hoàn tất, đã chi tiền cho chủ xe", text: `Đã chi ${Market.money(detail.payout.amount)} cho chủ xe${detail.payout.paidAt ? ` lúc ${Market.date(detail.payout.paidAt)}` : ""}${detail.payout.bankReference ? ` · mã ${escapeText(detail.payout.bankReference)}` : ""}.`, actions: host ? '<a class="trip-next-link" href="./host-payouts.html">Xem thu nhập</a>' : "" };
                if (host && detail.payout?.status === "Pending")
                    return { tone: "wait", title: `Sàn sẽ chi ${Market.money(detail.payout.amount)} cho bạn`, text: `Khoản chi đã tạo (${Market.money(detail.payout.grossRental)} trừ hoa hồng ${Market.money(detail.payout.commission)}), đang chờ sàn chuyển khoản.`, actions: '<a class="trip-next-link" href="./host-payouts.html">Xem thu nhập</a>' };
                return { tone: "done", title: "Chuyến đã hoàn tất", text: admin ? "Tạo khoản chi cho chủ xe ở nút Thao tác khác." : host ? "Sàn sẽ chi tiền thuê cho bạn; theo dõi ở mục Thu nhập." : "Không còn việc cần làm.", actions: host ? '<a class="trip-next-link" href="./host-payouts.html">Xem thu nhập</a>' : "" };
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
        <h1>${carName}</h1><p class="trip-plate">${Number(b.car.year) || ""}${b.car.licensePlate ? ` · ${escapeText(b.car.licensePlate)}` : ""}</p><span class="trip-status trip-status--${tone}">${escapeText(Market.status(b.status))}</span>${Market.late(b) ? ` <span class="trip-status trip-status--danger">${Market.late(b).kind === "pickup" ? "Quá giờ nhận xe" : "Quá giờ trả xe"}</span>` : ""}`;
    renderSteps(b);
    renderNext(nextStep(b, { customer, host, admin, staff: Market.staff(), detail }));
    const image = CarUI.thumb(b.car.imageUrl, 480);
    const staffView = Market.staff();
    const people = [
        customer || staffView ? personCard("Chủ xe", b.host?.name || "Chủ xe", b.host?.phone, { visible: b.contactVisible, link: b.hostUserId ? `./public-host.html?id=${b.hostUserId}` : "" }) : "",
        host || staffView ? personCard("Khách thuê", b.customer?.fullName || "Khách", b.customer?.phoneNumber, { visible: b.contactVisible }) : "",
    ].join("");
    summary.innerHTML = `<section class="market-panel trip-car">
        <img class="trip-car-photo" src="${image}" alt="${carName}" width="320" height="200" onerror="this.src='./images/car-placeholder.svg'">
        <div class="trip-car-body">
            <div class="trip-dates">
                <div><span>Nhận xe</span><strong>${Market.date(b.startDate)}</strong></div>
                <div class="trip-dates-arrow" aria-hidden="true">→</div>
                <div><span>Trả xe</span><strong>${Market.date(b.endDate)}</strong></div>
            </div>
            <dl class="trip-facts">
                <div><dt>Thời gian</dt><dd>${tripSpan(b)}</dd></div>
                <div><dt>Hình thức</dt><dd>${b.pickupMethod === "Delivery" ? `Giao xe tận nơi${Number(b.deliveryKm) ? ` · khoảng ${Number(b.deliveryKm).toLocaleString("vi-VN")} km` : ""}` : "Nhận tại điểm của chủ xe"}</dd></div>
                <div><dt>Thanh toán</dt><dd>${b.paymentPlan === "Full" ? "Trả hết qua sàn" : "Trả trước, phần còn lại trả sau"}${b.instantBooked ? ' · <span class="trip-chip trip-chip--ok">Đặt nhanh</span>' : ""}</dd></div>
                <div><dt>Đặt cọc</dt><dd>${escapeText(depositState(b))}${b.securityNote ? `<small class="trip-muted">${escapeText(b.securityNote)}</small>` : ""}</dd></div>
                <div class="trip-facts-wide"><dt>Nơi nhận</dt><dd>${escapeText(b.deliveryAddress || b.car.rentalLocation)} ${mapsLink(b)}${b.contactVisible || b.deliveryAddress || ["Cancelled", "Expired"].includes(b.status) ? "" : '<small class="trip-muted">Địa chỉ chính xác hiện khi chuyến được xác nhận.</small>'}</dd></div>
            </dl>
        </div>
        <div class="trip-people">${people}</div>
    </section>`;
    TripChat.mount(document.getElementById("tripChat"), b, customer ? "customer" : host ? "host" : "staff");
    // Cột phải (tầng 1): tổng tiền, phần còn phải trả và các nút chính. Chi tiết từng khoản nằm trong dòng "Thanh toán".
    const due = Number(b.rentalDue) || 0;
    const extraDue = Math.max(0, (Number(b.extraFees) || 0) - (Number(b.extraPaid) || 0));
    const securityDue = b.depositMethod === "Platform" ? Math.max(0, Number(b.securityDepositRequired) - Number(b.securityPaid)) : 0;
    const owed = due + extraDue + securityDue;
    const staff = Market.staff();
    const refundDeclared = !!detail.refundAccount?.refundBankAccount;
    // Một nút gom mọi thay đổi / thao tác ít dùng (như nút "Change trip" của Turo), thay cho khung "Thao tác khác".
    const changes = [];
    // Đã có yêu cầu hủy đang chờ thì không mời hủy lần nữa (Service cũng chặn) hay gia hạn chuyến sắp bị hủy.
    const cancelOpen = b.cancellations.some((c) => c.status === "Pending");
    // Service chỉ nhận gia hạn trước giờ trả xe, nên quá giờ trả thì không mời gia hạn.
    const beforeEnd = toVietnamDate(b.endDate) > new Date();
    if (customer && ["Confirmed", "InProgress"].includes(b.status) && !cancelOpen && beforeEnd) changes.push(jumpButton("extensionPanel", "Xin gia hạn"));
    if (["Pending", "AwaitingDeposit", "Confirmed"].includes(b.status) && !cancelOpen) changes.push(actionButton("cancel", "Hủy chuyến"));
    const refundUseful = ["Pending", "AwaitingDeposit", "Confirmed"].includes(b.status) || (b.transactions || []).some((t) => t.status === "PendingRefund");
    const refundButton = customer && refundUseful ? actionButton("refund-account", refundDeclared ? "Sửa tài khoản nhận hoàn tiền" : "Khai báo tài khoản nhận hoàn tiền") : "";
    if (host && ["Confirmed", "AwaitingDeposit"].includes(b.status) && !cancelOpen) changes.push(actionButton("no-show", "Báo khách chưa đến nhận"));
    if (host && b.status === "Completed") changes.push(actionButton("early-refund", "Đề xuất hoàn khi trả sớm"));
    // Hoàn bảo đảm chỉ áp dụng khi sàn đang giữ tiền cọc (cọc chuyển qua sàn); cọc tiền mặt / xe máy do chủ xe trả lại.
    if (staff && b.status === "Completed" && Number(b.securityPaid) > 0) changes.push(actionButton("release-security", "Tạo khoản hoàn bảo đảm"));
    // Quyết toán theo đúng trạng thái: chưa có → tạo; đang chờ chi → xác nhận đã chi; đã chi → không còn nút.
    if (admin && ["Completed", "Cancelled"].includes(b.status)) {
        if (!detail.payout) changes.push(actionButton("payout", "Tạo khoản chi cho chủ xe"));
        else if (detail.payout.status === "Pending") changes.push(actionButton("payout-paid", "Xác nhận đã chi cho chủ xe"), actionButton("payout-destination", "Cập nhật nơi nhận khoản chưa chi"));
    }
    // Chuyến không còn gì để đổi: tài khoản nhận hoàn chỉ là một lối tắt bên dưới, không cần nút "Thay đổi chuyến".
    if (refundButton && changes.length) changes.push(refundButton);
    const links = [
        refundButton && !changes.length ? refundButton.replace("<button ", '<button class="secondary" ') : "",
        b.contractId ? actionButton("contract", "Hợp đồng · in / lưu PDF", "", "secondary") : "",
        trackingLinks(b, customer || host),
        `<a class="trip-link" href="./support.html?bookingId=${b.id}">Hỗ trợ / khiếu nại</a>`,
    ].join("");
    document.getElementById("tripAside").innerHTML = `<section class="market-panel trip-sum">
        <p class="trip-sum-label">Tổng tiền thuê</p>
        <p class="trip-sum-total">${Market.money(b.totalPrice)}</p>
        <dl class="trip-money">
            ${moneyRow("Đã trả", Market.money((Number(b.rentalPaid) || 0) + (Number(b.extraPaid) || 0)))}
            ${moneyRow("Còn phải trả", Market.money(owed), owed > 0 ? " is-due" : "")}
            ${(host || admin) && detail.payout ? moneyRow("Chi cho chủ xe", `${Market.money(detail.payout.amount)} · ${detail.payout.status === "Paid" ? "đã chi" : "chờ chi"}`) : ""}
        </dl>
        ${b.holdExpiresAt && ["Pending", "AwaitingDeposit"].includes(b.status) ? `<p class="trip-hold">Giữ chỗ đến <strong>${Market.date(b.holdExpiresAt)}</strong></p>` : ""}
        ${changes.length ? `<details class="trip-change"><summary>${customer ? "Thay đổi chuyến" : "Thao tác khác"}</summary><div class="trip-change-menu">${changes.join("")}</div></details>` : ""}
        <div class="trip-links">${links}</div>
    </section>`;
    // Form cần làm ngay: gia hạn (ẩn tới khi chọn "Xin gia hạn") và biên bản giao / trả xe của chủ xe, nhân viên.
    let forms = "";
    if (customer && ["Confirmed", "InProgress"].includes(b.status))
        forms += `<details class="trip-form-wrap" id="extensionPanel" open hidden><summary><span>Xin gia hạn</span><small>Tính theo giờ hoặc theo ngày, xem giá trước khi gửi</small></summary><form id="extensionForm" class="market-form trip-form"><div class="trip-quick" role="group" aria-label="Thêm nhanh">${[[2, "+2 giờ"], [4, "+4 giờ"], [24, "+1 ngày"], [48, "+2 ngày"]].map(([hours, label]) => `<button type="button" class="secondary" data-extend="${hours}">${label}</button>`).join("")}</div><div class="market-grid"><label>Giờ trả mới<input name="newEndDate" type="datetime-local" required></label><label>Lý do<input name="reason" maxlength="1000" required placeholder="Ví dụ: về trễ hơn dự kiến"></label></div><button>Xem giá và gửi yêu cầu</button></form></details>`;
    const isHandover = ["Confirmed", "AwaitingHandoverConfirmation"].includes(b.status);
    if ((host || staff) && ["Confirmed", "InProgress", "AwaitingHandoverConfirmation", "AwaitingReturnConfirmation"].includes(b.status))
        forms += handoverOpensAt(b)
            ? `<div class="trip-form-wrap trip-locked" id="inspectionPanel"><p><strong>Biên bản giao xe mở lúc ${Market.date(handoverOpensAt(b))}</strong></p><p class="trip-muted">Biên bản chỉ lập được trong ${Number(publicSettings?.policy?.handoverOpenHours ?? 6)} giờ trước giờ nhận xe, để ảnh và số km đúng với lúc giao. Đến giờ, mở lại trang này.</p></div>`
            : TripChecklist.form(b, { isHandover, moneyChecks: inspectionChecks(b, host) });
    tripActions.innerHTML = forms ? `<div class="trip-todo">${forms}</div>` : "";
    formTouched = false;
    const checklist = document.getElementById("inspectionForm");
    if (checklist?.dataset.checklist) TripChecklist.refreshCounts(checklist);
    document.getElementById("tripRows").innerHTML = [
        paymentRow(b, { customer, host, admin, staff, detail, settings, due, extraDue, owed }),
        reportRows(b, customer),
        requestRow(b, { customer, host, admin, staff }),
        historyRow(b),
    ].join("");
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
// Tầng 2: mỗi phần là một dòng tóm tắt, bấm để mở. Phần đang cần người xem xử lý thì mở sẵn.
function tripRow(id, title, meta, body, { open = false, attention = false } = {}) {
    return `<details class="trip-row${attention ? " needs-you" : ""}" id="${id}"${open ? " open" : ""}><summary><span class="trip-row-title">${title}</span><span class="trip-row-meta">${meta}</span></summary><div class="trip-row-body">${body}</div></details>`;
}
function paymentRow(b, { customer, host, admin, staff, detail, settings, due, extraDue, owed }) {
    const txs = b.transactions || [];
    const actionable = txs.some((t) => (customer && t.status === "PendingTransfer") || (staff && ["PendingConfirmation", "PendingRefund"].includes(t.status)));
    const checking = txs.some((t) => t.status === "PendingConfirmation");
    const state = owed > 0 ? `còn ${Market.money(owed)}` : checking ? "chờ ngân hàng xác nhận" : txs.length ? "đã trả đủ" : "chưa có khoản nào";
    const rentalLines = b.quote?.dailyPrices?.length ? `<details class="trip-quote"><summary>Tiền thuê được tính thế nào</summary><dl class="lines">${CarUI.quoteLines(b.quote)}</dl>${Number(b.totalPrice) > Number(b.quote.totalPrice) ? `<p class="trip-muted">Đã cộng thêm ${Market.money(b.totalPrice - b.quote.totalPrice)} tiền gia hạn.</p>` : ""}</details>` : "";
    const breakdown = [
        moneyRow("Đã trả tiền thuê", Market.money(b.rentalPaid)),
        due > 0 ? moneyRow("Tiền thuê còn thiếu", Market.money(due), " is-due") : "",
        b.holdExpiresAt && ["Pending", "AwaitingDeposit"].includes(b.status) && Number(b.depositRequired) ? moneyRow("Cần trả trước để giữ xe", Market.money(b.depositRequired)) : "",
        b.depositMethod === "Platform"
            ? moneyRow("Tiền bảo đảm", `${Market.money(b.securityPaid)} / ${Market.money(b.securityDepositRequired)}`)
            : moneyRow("Đặt cọc", b.depositMethod === "None" ? "Không cần" : b.depositMethod === "Motorbike" ? "Xe máy + giấy tờ" : Market.money(b.securityDepositRequired)),
        Number(b.hostCash) ? moneyRow("Chủ xe thu trực tiếp", Market.money(b.hostCash)) : "",
        Number(b.extraFees) ? moneyRow("Phí phát sinh", `${Market.money(b.extraFees)} · đã trả ${Market.money(b.extraPaid)}`, extraDue > 0 ? " is-due" : "") : "",
        (host || admin) && b.commissionAmount != null ? moneyRow("Phí dịch vụ của sàn", Market.money(b.commissionAmount)) : "",
        detail.payout ? moneyRow("Chi cho chủ xe", `${Market.money(detail.payout.amount)} · ${detail.payout.status === "Paid" ? "đã chi" : "chờ chi"}`) : "",
    ].join("");
    // Không tự cập nhật Paid khi khách bấm báo đã chuyển tiền.
    const list =
        txs
            .map(
                (t) => `<article class="trip-tx">
        <div class="trip-tx-head"><strong>${escapeText(Market.status(t.kind))} · ${Market.money(t.amount)}</strong><span class="trip-chip trip-chip--${t.status === "Paid" ? "done" : ["Voided", "Rejected"].includes(t.status) ? "danger" : "wait"}">${escapeText(Market.status(t.status))}</span></div>
        <p>#${t.id} · Nội dung chuyển <strong>${escapeText(t.transferContent)}</strong>${Number(t.expectedAmount) && Number(t.expectedAmount) !== Number(t.amount) ? ` · dự kiến ${Market.money(t.expectedAmount)}` : ""}</p>
        ${t.note || t.bankReference ? `<p class="trip-muted">${t.note ? `Ghi chú: ${escapeText(t.note)}` : ""}${t.note && t.bankReference ? " · " : ""}${t.bankReference ? `Mã ngân hàng: ${escapeText(t.bankReference)}` : ""}</p>` : ""}
        <div class="market-actions">
        ${customer && t.status === "PendingTransfer" ? actionButton("show-qr", "Xem mã QR chuyển khoản", t.id, "primary") + actionButton("transferred", "Tôi đã chuyển tiền", t.id) : ""}
        ${staff && t.status === "PendingConfirmation" ? actionButton("confirm-payment", "Xác nhận đã nhận tiền", t.id, "primary") + actionButton("reject-payment", "Chưa nhận / từ chối", t.id) : ""}
        ${staff && t.status === "PendingRefund" ? actionButton("refund", "Xác nhận đã hoàn tiền", t.id, "primary") : ""}</div></article>`,
            )
            .join("") || `<p class="trip-empty">Chưa có giao dịch nào.</p>`;
    const refund = detail.refundAccount?.refundBankAccount
        ? `<p class="trip-refund"><span>Tài khoản nhận hoàn</span>${escapeText(detail.refundAccount.refundBankName)} · ${escapeText(detail.refundAccount.refundBankAccount)} · ${escapeText(detail.refundAccount.refundAccountHolder)}${customer ? ` <button type="button" class="trip-inline-edit" data-action="refund-account" data-id="">Sửa</button>` : ""}</p>`
        : "";
    const body = `<dl class="trip-money trip-money--detail">${breakdown}</dl>${rentalLines}<p class="trip-bank"><span>Chuyển khoản tới</span><strong>${escapeText(settings.bank.name)} · ${escapeText(settings.bank.account)}</strong> · ${escapeText(settings.bank.holder)}</p><div id="transactionList">${list}</div>${refund}`;
    return tripRow("paymentsPanel", "Thanh toán", `${txs.length} khoản · ${state}`, body, { open: actionable, attention: actionable });
}
function reportRows(b, customer) {
    const reports = [
        ["handover", b.handover, "Biên bản nhận xe"],
        ["return", b.returnReport, "Biên bản trả xe"],
    ].filter(([, report]) => report);
    const expected = ["Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation", "Completed"].includes(b.status);
    const rows = reports.map(([kind, report, title]) => {
        const photos = JSON.parse(report.photoUrlsJson || "[]");
        const waiting = !report.customerConfirmedAt;
        const meta = `${waiting ? "Chờ khách xác nhận" : "Khách đã xác nhận"} · ${Number(report.odometer).toLocaleString("vi-VN")} km · ${report.fuelPercent}% · ${photos.length} ảnh`;
        const body = `<dl class="trip-facts"><div><dt>Đồng hồ</dt><dd>${Number(report.odometer).toLocaleString("vi-VN")} km</dd></div><div><dt>Xăng / pin</dt><dd>${report.fuelPercent}%</dd></div><div class="trip-facts-wide"><dt>Tình trạng</dt><dd class="trip-condition">${escapeText(report.carCondition)}</dd></div></dl>${kind === "return" ? `<p class="trip-muted">Vượt ${report.extraKilometers || 0} km · ${Market.money(report.extraKmFee)} · Phí trễ ${Market.money(report.lateFee)} · Hư hỏng ${Market.money(report.damageFee)}</p>` : ""}${[report.accessories ? `Phụ kiện: ${escapeText(report.accessories)}` : "", report.note ? `Ghi chú: ${escapeText(report.note)}` : ""].filter(Boolean).map((line) => `<p class="trip-muted">${line}</p>`).join("")}<div class="market-photos">${photos.map((url) => `<img data-inspection-image="${escapeText(url)}" alt="Ảnh biên bản">`).join("")}</div>${customer && waiting ? `<div class="market-actions">${actionButton(`confirm-${kind}`, "Tôi đồng ý biên bản", "", "primary")}</div>` : ""}`;
        return tripRow(`report-${kind}`, title, meta, body, { open: customer && waiting, attention: customer && waiting });
    });
    if (!rows.length && expected) rows.push('<div class="trip-row is-empty"><span class="trip-row-title">Biên bản giao nhận</span><span class="trip-row-meta">Chưa lập · chủ xe lập khi giao xe</span></div>');
    return rows.length ? `<div id="inspectionList">${rows.join("")}</div>` : "";
}
function requestRow(b, { customer, host, admin, staff }) {
    const items = [
        ...b.cancellations.map((c) => ({
            pending: c.status === "Pending",
            mine: staff && c.status === "Pending",
            html: `<div class="trip-request"><p><strong>Yêu cầu hủy #${c.id}</strong> · ${escapeText(Market.status(c.status))}</p><p class="trip-muted">${escapeText(c.reason)} · ${c.status === "Pending" ? "Đang chờ xử lý" : `Phí ${Market.money(c.fee)} · Hoàn ${Market.money(c.refundAmount)}`}</p>${staff && c.status === "Pending" ? `<div class="market-actions">${actionButton("approve-cancel", "Duyệt hủy", "", "primary") + actionButton("reject-cancel", "Từ chối hủy")}</div>` : ""}</div>`,
        })),
        ...b.changeRequests.map((c) => ({
            pending: c.status === "Pending",
            mine: (host || admin) && c.status === "Pending",
            html: `<div class="trip-request"><p><strong>Gia hạn đến ${Market.date(c.newEndDate)}</strong> · ${escapeText(Market.status(c.status))}</p><p class="trip-muted">Thêm ${Market.money(c.additionalPrice)}</p>${(host || admin) && c.status === "Pending" ? `<div class="market-actions">${actionButton("approve-extension", "Duyệt gia hạn", "", "primary") + actionButton("reject-extension", "Từ chối gia hạn")}</div>` : ""}</div>`,
        })),
        ...(b.earlyReturnRefunds || []).map((r) => ({
            pending: r.status === "PendingCustomer",
            mine: customer && r.status === "PendingCustomer",
            html: `<div class="trip-request"><p><strong>Hoàn khi trả sớm: ${Market.money(r.amount)}</strong> · ${escapeText(Market.status(r.status))}</p><p class="trip-muted">${escapeText(r.reason)}</p>${customer && r.status === "PendingCustomer" ? `<div class="market-actions">${actionButton("accept-early-refund", "Đồng ý khoản hoàn", "", "primary") + actionButton("reject-early-refund", "Chưa đồng ý")}</div>` : ""}</div>`,
        })),
    ];
    if (!items.length) return "";
    const pending = items.filter((item) => item.pending).length;
    const mine = items.some((item) => item.mine);
    return tripRow("requestPanel", "Yêu cầu hủy / gia hạn", `${items.length} yêu cầu${pending ? ` · ${pending} chờ xử lý` : ""}`, `<div id="requestList">${items.map((item) => item.html).join("")}</div>`, { open: mine, attention: mine });
}
const HISTORY_FIRST = 5;
function historyRow(b) {
    const events = [...b.timeline].sort((x, y) => new Date(y.createdAt) - new Date(x.createdAt));
    if (!events.length) return tripRow("historyPanel", "Lịch sử", "Chưa có hoạt động", '<p class="trip-empty">Chưa có hoạt động.</p>');
    const items = events.map((e, index) => `<li${index >= HISTORY_FIRST ? " hidden" : ""}><time>${Market.date(e.createdAt)}</time><span>${escapeText(e.description)}</span></li>`).join("");
    const more = events.length > HISTORY_FIRST ? `<button type="button" class="trip-history-more" data-history-more>Xem thêm ${events.length - HISTORY_FIRST} sự kiện</button>` : "";
    return tripRow("historyPanel", "Lịch sử", `${events.length} sự kiện · mới nhất ${Market.date(events[0].createdAt)}`, `<ol class="trip-timeline" id="timeline">${items}</ol>${more}`);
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
    target.hidden = false;
    if (target.tagName === "DETAILS") target.open = true;
    // Mục nằm trong dòng tóm tắt đang gập (biên bản, yêu cầu…): mở dòng chứa nó và các dòng bên trong.
    for (let parent = target.parentElement; parent; parent = parent.parentElement) if (parent.tagName === "DETAILS") parent.open = true;
    target.querySelectorAll(":scope > details.trip-row").forEach((row) => (row.open = true));
    jump.closest("details.trip-change")?.removeAttribute("open");
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    target.classList.remove("is-flash");
    void target.offsetWidth;
    target.classList.add("is-flash");
    target.querySelector("input:not([type=hidden]):not([type=radio]), summary, button")?.focus({ preventScroll: true });
});
// Lịch sử chỉ hiện vài sự kiện mới nhất; nút "Xem thêm" mở phần còn lại.
document.addEventListener("click", (event) => {
    const more = event.target.closest("[data-history-more]");
    if (!more) return;
    more.previousElementSibling?.querySelectorAll("li[hidden]").forEach((item) => (item.hidden = false));
    more.remove();
});
// Đổi loại khoản thì điền sẵn đúng số tiền còn thiếu của loại đó.
document.addEventListener("change", (event) => {
    if (event.target.matches('#transactionForm select[name="kind"]'))
        event.target.form.amount.value = event.target.selectedOptions[0]?.dataset.amount || "";
});
// In trang: mở hết các dòng tóm tắt để bản in đủ thông tin.
window.addEventListener("beforeprint", () => document.querySelectorAll("details.trip-row").forEach((row) => (row.open = true)));
// Chọn nhanh giờ gia hạn: cộng vào giờ trả hiện tại.
document.addEventListener("click", (event) => {
    const quick = event.target.closest("[data-extend]");
    if (!quick || !currentTrip) return;
    const input = quick.form.elements.newEndDate;
    const end = new Date(toVietnamDate(currentTrip.endDate).getTime() + (Number(quick.dataset.extend) + 7) * 3600000).toISOString().slice(0, 16);
    if (input._flatpickr) input._flatpickr.setDate(end, true);
    else input.value = end;
});
// Trang tự cập nhật khi bên kia vừa thao tác (nhận đơn, xác nhận biên bản, tiền về…).
// Không tải lại khi người xem đang điền dở biểu mẫu hoặc đang mở hộp thoại.
let formTouched = false;
tripActions.addEventListener("input", () => (formTouched = true));
const tripState = (b) =>
    JSON.stringify([b.status, b.endDate, b.rentalPaid, b.extraFees, b.extraPaid, b.securityReturnedAt, ...["transactions", "cancellations", "changeRequests", "earlyReturnRefunds"].map((key) => (b[key] || []).map((item) => [item.id, item.status])), b.handover?.actualAt, b.returnReport?.actualAt]);
async function watchTrip() {
    if (document.hidden || !currentTrip) return;
    try {
        const { booking } = await Market.api(`/rental-bookings/${tripId}`, { soft: true });
        TripChat.unread(booking.unreadMessages);
        if (formTouched || document.querySelector("dialog[open]") || tripState(booking) === tripState(currentTrip)) return;
        await loadTrip();
        UI.toast("Chuyến vừa được cập nhật", "info");
    } catch {
        /* Mất mạng tạm thời: lần sau thử lại. */
    }
}
registerTripForms(() => ({ bookingId: tripId, booking: currentTrip }), loadTrip);
Market.run(async () => {
    await loadTrip();
    setInterval(watchTrip, 15000);
    // Vừa đặt xong (moi=1): chuyến đặt nhanh thì mở luôn mã QR để khách giữ xe.
    const url = new URL(location.href);
    if (url.searchParams.get("moi") !== "1") return;
    url.searchParams.delete("moi");
    history.replaceState(null, "", url);
    // Nút đứng đầu là cách trả khách đã chọn lúc đặt (trả hết hoặc trả trước).
    if (currentTrip.status === "AwaitingDeposit") document.querySelector('#tripNext [data-action^="pay-"], #tripNext [data-action="show-qr"]')?.click();
    else UI.toast("Đã gửi yêu cầu thuê xe. Chủ xe trả lời là bạn nhận thông báo ngay.", "success", { duration: 7000 });
});
