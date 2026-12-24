// Thanh toán bằng chuyển khoản có mã VietQR: server mở khoản cần trả (POST /pay), trình duyệt dựng mã QR
// theo chuẩn EMVCo/Napas từ số tài khoản sàn, số tiền và nội dung chuyển. Không gọi dịch vụ bên ngoài.
const VietQr = {
    field(id, value) {
        const text = String(value);
        return `${id}${String(text.length).padStart(2, "0")}${text}`;
    },
    crc16(text) {
        let crc = 0xffff;
        for (let i = 0; i < text.length; i++) {
            crc ^= text.charCodeAt(i) << 8;
            for (let bit = 0; bit < 8; bit++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
        }
        return crc.toString(16).toUpperCase().padStart(4, "0");
    },
    payload({ bin, account, amount, content }) {
        const f = VietQr.field;
        const merchant = f("00", "A000000727") + f("01", f("00", bin) + f("01", account)) + f("02", "QRIBFTTA");
        const body =
            f("00", "01") + f("01", "12") + f("38", merchant) + f("53", "704") + f("54", Math.round(Number(amount))) + f("58", "VN") + f("62", f("08", content)) + "6304";
        return body + VietQr.crc16(body);
    },
    svg(text) {
        if (typeof qrcode !== "function") return "";
        const qr = qrcode(0, "M");
        qr.addData(text);
        qr.make();
        return qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
    },
};

// Hộp thoại chuyển khoản: mã QR, thông tin tài khoản có nút sao chép, nút báo đã chuyển / giả lập.
function showPaymentDialog(transaction, context) {
    const settings = context.settings || {};
    const bank = settings.bank || {};
    const canQr = bank.bin && bank.account;
    const qr = canQr ? VietQr.svg(VietQr.payload({ bin: bank.bin, account: bank.account, amount: transaction.amount, content: transaction.transferContent })) : "";
    const auto = settings.payments?.autoConfirm;
    const simulate = settings.payments?.simulation;
    return new Promise((resolve) => {
        const dialog = document.createElement("dialog");
        dialog.className = "modal pay-modal";
        const copy = (label, value) =>
            `<div class="pay-row"><span>${label}</span><strong>${escapeText(value)}</strong><button type="button" class="pay-copy" data-copy="${escapeText(value)}">Sao chép</button></div>`;
        dialog.innerHTML = `<form method="dialog" class="modal-card">
            <h2 tabindex="-1" autofocus>Chuyển khoản ${Market.money(transaction.amount)}</h2>
            <p class="pay-lead">Mở ứng dụng ngân hàng, quét mã bên dưới. Số tiền và nội dung đã điền sẵn.</p>
            ${qr ? `<div class="pay-qr" role="img" aria-label="Mã QR chuyển khoản">${qr}</div>` : ""}
            <div class="pay-info">
                ${copy("Ngân hàng", bank.name || "")}
                ${copy("Số tài khoản", bank.account || "")}
                ${copy("Chủ tài khoản", bank.holder || "")}
                ${copy("Số tiền", String(Math.round(transaction.amount)))}
                ${copy("Nội dung", transaction.transferContent || "")}
            </div>
            <p class="pay-note">${auto ? "Hệ thống tự xác nhận trong vài giây sau khi tiền về." : "Sau khi chuyển, bấm “Tôi đã chuyển khoản” để sàn đối soát."} Giữ đúng nội dung chuyển để tiền khớp với đơn.</p>
            <div class="modal-actions">
                <button type="submit" value="close" class="secondary">Để sau</button>
                ${simulate ? '<button type="submit" value="simulate" class="secondary" title="Chỉ có ở bản thử nghiệm">Giả lập tiền về</button>' : ""}
                ${auto ? "" : '<button type="submit" value="transferred">Tôi đã chuyển khoản</button>'}
            </div>
        </form>`;
        dialog.addEventListener("click", (event) => {
            const button = event.target.closest("[data-copy]");
            if (!button) return;
            event.preventDefault();
            navigator.clipboard?.writeText(button.dataset.copy).then(
                () => UI.toast("Đã sao chép", "success", { duration: 1500 }),
                () => UI.toast("Không sao chép được, hãy chọn và sao chép thủ công", "error"),
            );
        });
        dialog.addEventListener("close", () => {
            resolve(dialog.returnValue || "close");
            dialog.remove();
        });
        document.body.appendChild(dialog);
        dialog.showModal();
    });
}

TripFeatureActions.register(["pay-deposit", "pay-full", "pay-extra", "show-qr"], async (action, id, context) => {
    const { bookingId, booking } = context;
    let transaction;
    if (action === "show-qr") {
        transaction = booking.transactions.find((t) => t.id === id);
        if (!transaction) return false;
        transaction = { ...transaction, amount: transaction.expectedAmount || transaction.amount };
    } else {
        transaction = await Market.post(`/rental-bookings/${bookingId}/pay`, {
            kind: action === "pay-extra" ? "ExtraFee" : "Rental",
            plan: action === "pay-full" ? "Full" : action === "pay-deposit" ? "Deposit" : "",
        });
    }
    const choice = await showPaymentDialog(transaction, { settings: context.settings });
    if (choice === "transferred") {
        await Market.post(`/rental-bookings/${bookingId}/transactions/${transaction.id}/transferred`);
        UI.toast("Đã báo chuyển khoản. Sàn sẽ đối soát và báo lại cho bạn.", "success");
    } else if (choice === "simulate") {
        const result = (await Market.post(`/payments/simulate/${bookingId}/${transaction.id}`))?.result;
        const text = {
            matched: "Ngân hàng (giả lập) đã báo tiền về, khoản đã được xác nhận.",
            duplicate: "Khoản này đã được ghi nhận trước đó.",
            unmatched: "Tiền về nhưng không khớp khoản nào, sàn sẽ kiểm tra thủ công.",
            ignored: "Giao dịch không phải tiền vào, bỏ qua.",
        }[result];
        UI.toast(text || "Đã giả lập tiền về", result === "matched" ? "success" : "info");
    }
    return true;
});
