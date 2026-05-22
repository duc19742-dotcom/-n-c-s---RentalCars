const paymentSummary = document.getElementById("paymentSummary");
const bankInfo = document.getElementById("bankInfo");
const markTransferredButton = document.getElementById("markTransferredButton");
const message = document.getElementById("message");

const params = new URLSearchParams(window.location.search);
const bookingId = params.get("bookingId");

let currentPayment = null;

function getToken() {
    return localStorage.getItem("token");
}

function formatMoney(value) {
    return Number(value || 0).toLocaleString("vi-VN");
}

function formatDate(dateValue) {
    if (!dateValue) {
        return "Chưa cập nhật";
    }

    return new Date(dateValue).toLocaleString("vi-VN");
}

async function ensurePaymentExists() {
    const token = getToken();

    const createResponse = await fetch(`${API_BASE_URL}/payments/create-from-booking`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ bookingId: Number(bookingId) })
    });

    const createText = await createResponse.text();
    let createResult = {};

    if (createText) {
        createResult = JSON.parse(createText);
    }

    if (!createResponse.ok) {
        const fallbackResponse = await fetch(`${API_BASE_URL}/payments/by-booking/${bookingId}`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const fallbackText = await fallbackResponse.text();
        let fallbackResult = {};

        if (fallbackText) {
            fallbackResult = JSON.parse(fallbackText);
        }

        if (!fallbackResponse.ok) {
            throw new Error(createResult.message || fallbackResult.message || "Không thể tạo thanh toán");
        }

        return fallbackResult;
    }

    return createResult.payment;
}

function renderPayment(payment) {
    currentPayment = payment;

    paymentSummary.innerHTML = `
        <div class="summary-row"><span>Booking ID</span><strong>#${payment.bookingId}</strong></div>
        <div class="summary-row"><span>Khách hàng</span><strong>${payment.customerName}</strong></div>
        <div class="summary-row"><span>Xe</span><strong>${payment.carName}</strong></div>
        <div class="summary-row"><span>Số tiền</span><strong>${formatMoney(payment.amount)} VND</strong></div>
        <div class="summary-row"><span>Phương thức</span><strong>${payment.paymentMethod}</strong></div>
        <div class="summary-row"><span>Trạng thái</span><strong>${payment.status}</strong></div>
        <div class="summary-row"><span>Mã giao dịch</span><strong>${payment.transactionCode}</strong></div>
        <div class="summary-row"><span>Ngày tạo</span><strong>${formatDate(payment.createdAt)}</strong></div>
    `;

    bankInfo.innerHTML = `
        <div class="bank-info__row"><span>Ngân hàng</span><strong>${payment.bankName}</strong></div>
        <div class="bank-info__row"><span>Số tài khoản</span><strong>${payment.accountNumber}</strong></div>
        <div class="bank-info__row"><span>Chủ tài khoản</span><strong>${payment.accountHolder}</strong></div>
        <div class="bank-info__row"><span>Nội dung CK</span><strong>${payment.transferContent}</strong></div>
        <div class="bank-info__row"><span>Số tiền</span><strong>${formatMoney(payment.amount)} VND</strong></div>
    `;

    if (payment.status === "PendingConfirmation") {
        markTransferredButton.disabled = true;
        markTransferredButton.textContent = "Đã gửi yêu cầu xác nhận";
    } else if (payment.status === "Paid") {
        markTransferredButton.disabled = true;
        markTransferredButton.textContent = "Đã thanh toán";
    }
}

async function loadPayment() {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    if (!bookingId) {
        message.textContent = "Thiếu bookingId";
        message.style.color = "red";
        return;
    }

    try {
        const payment = await ensurePaymentExists();
        renderPayment(payment);
    } catch (error) {
        message.textContent = error.message || "Không tải được thông tin thanh toán";
        message.style.color = "red";
        console.error(error);
    }
}

markTransferredButton.addEventListener("click", async function () {
    const token = getToken();

    if (!token || !currentPayment) {
        return;
    }

    const note = document.getElementById("transferNote").value.trim();

    try {
        const response = await fetch(`${API_BASE_URL}/payments/${currentPayment.id}/mark-transferred`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ note: note })
        });

        const text = await response.text();
        let result = {};

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Không thể ghi nhận chuyển khoản";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Đã ghi nhận yêu cầu xác nhận chuyển khoản";
        message.style.color = "green";

        setTimeout(() => {
            window.location.href = `./payment-success.html?bookingId=${bookingId}`;
        }, 1200);
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});

loadPayment();