const paymentSummary = document.getElementById("paymentSummary");
const bankInfo = document.getElementById("bankInfo");
const markTransferredButton = document.getElementById("markTransferredButton");
const message = document.getElementById("message");
const bookingId = new URLSearchParams(window.location.search).get("bookingId");
let currentPayment = null;

function getToken() {
    return localStorage.getItem("token");
}
function formatMoney(value) {
    return formatVnd(value);
}
function formatDate(value) {
    return formatDateTime(value, "Chưa cập nhật");
}
function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}
function getPaymentStatusLabel(status) {
    if (status === "Paid") return "Đã thanh toán";
    if (status === "PendingConfirmation") return "Chờ xác nhận";
    if (status === "Rejected") return "Bị từ chối xác nhận";
    return "Chờ chuyển khoản";
}

async function ensurePaymentExists() {
    const headers = { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` };
    const createResponse = await fetch(`${API_BASE_URL}/payments/create-from-booking`, {
        method: "POST",
        headers,
        body: JSON.stringify({ bookingId: Number(bookingId) }),
    });
    const created = await createResponse.json().catch(() => ({}));
    if (createResponse.ok) return created.payment;
    const fallbackResponse = await fetch(`${API_BASE_URL}/payments/by-booking/${bookingId}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
    });
    const fallback = await fallbackResponse.json().catch(() => ({}));
    if (!fallbackResponse.ok)
        throw new Error(created.message || fallback.message || "Không thể tạo thanh toán.");
    return fallback;
}

function renderPayment(payment) {
    currentPayment = payment;
    paymentSummary.innerHTML = `
        <div class="summary-row"><span>Mã booking</span><strong>#${payment.bookingId}</strong></div>
        <div class="summary-row"><span>Khách hàng</span><strong>${payment.customerName}</strong></div>
        <div class="summary-row"><span>Xe</span><strong>${payment.carName}</strong></div>
        <div class="summary-row"><span>Số tiền</span><strong>${formatMoney(payment.amount)}</strong></div>
        <div class="summary-row"><span>Phương thức</span><strong>${payment.paymentMethod}</strong></div>
        <div class="summary-row"><span>Trạng thái</span><strong>${getPaymentStatusLabel(payment.status)}</strong></div>
        <div class="summary-row"><span>Mã giao dịch</span><strong>${payment.transactionCode}</strong></div>
        <div class="summary-row"><span>Ngày tạo</span><strong>${formatDate(payment.createdAt)}</strong></div>`;
    bankInfo.innerHTML = `
        <div class="bank-info__row"><span>Ngân hàng</span><strong>${payment.bankName}</strong></div>
        <div class="bank-info__row"><span>Số tài khoản</span><strong>${payment.accountNumber}</strong></div>
        <div class="bank-info__row"><span>Chủ tài khoản</span><strong>${payment.accountHolder}</strong></div>
        <div class="bank-info__row"><span>Nội dung CK</span><strong>${payment.transferContent}</strong></div>
        <div class="bank-info__row"><span>Số tiền</span><strong>${formatMoney(payment.amount)}</strong></div>`;
    if (payment.status === "PendingConfirmation") {
        markTransferredButton.disabled = true;
        markTransferredButton.textContent = "Đã gửi yêu cầu xác nhận";
    } else if (payment.status === "Paid") {
        markTransferredButton.disabled = true;
        markTransferredButton.textContent = "Đã thanh toán";
    } else if (payment.status === "Rejected") {
        markTransferredButton.disabled = false;
        markTransferredButton.textContent = "Gửi lại xác nhận chuyển khoản";
        showMessage(payment.note || "Thanh toán chưa được xác nhận. Vui lòng kiểm tra và gửi lại.", "error");
    } else {
        markTransferredButton.disabled = false;
        markTransferredButton.textContent = "Tôi đã chuyển khoản";
    }
}

async function loadPayment() {
    if (!getToken()) {
        showMessage("Bạn cần đăng nhập trước.", "error");
        return;
    }
    if (!bookingId) {
        showMessage("Thiếu mã booking.", "error");
        return;
    }
    try {
        renderPayment(await ensurePaymentExists());
    } catch (error) {
        showMessage(error.message || "Không tải được thông tin thanh toán.", "error");
    }
}

markTransferredButton.addEventListener("click", async () => {
    if (!getToken() || !currentPayment) return;
    try {
        const response = await fetch(`${API_BASE_URL}/payments/${currentPayment.id}/mark-transferred`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
            body: JSON.stringify({ note: document.getElementById("transferNote").value.trim() }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            showMessage(result.message || "Không thể ghi nhận chuyển khoản.", "error");
            return;
        }
        showMessage(result.message || "Đã ghi nhận yêu cầu xác nhận chuyển khoản.", "success");
        setTimeout(() => {
            window.location.href = `./payment-success.html?bookingId=${bookingId}`;
        }, 1000);
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
    }
});

// Đơn sàn mới chuyển qua màn chi tiết có nhiều giao dịch; giữ luồng cũ cho dữ liệu cũ.
(async () => {
    const id = new URLSearchParams(location.search).get("bookingId");
    if (id && localStorage.getItem("token")) {
        try {
            const response = await fetch(`${API_BASE_URL}/rental-bookings/${encodeURIComponent(id)}`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            const result = await response.json();
            if (response.ok && result.booking?.quoteSnapshot) {
                location.replace(`./trip.html?id=${encodeURIComponent(id)}`);
                return;
            }
        } catch {
            /* Luồng cũ vẫn xử lý lỗi mạng theo thông báo sẵn có. */
        }
    }
    await loadPayment();
})();
