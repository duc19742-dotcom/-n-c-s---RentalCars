const paymentList = document.getElementById("paymentList");
const paymentCount = document.getElementById("paymentCount");
const message = document.getElementById("message");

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

function escapeHtml(value) {
    return String(value || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

async function loadPayments() {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/payments`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const text = await response.text();
        let payments = [];

        if (text) {
            payments = JSON.parse(text);
        }

        if (!response.ok) {
            paymentList.innerHTML = `<div class="empty-state"><h3>Không tải được thanh toán</h3><p>Vui lòng thử lại sau.</p></div>`;
            paymentCount.textContent = "Tạm thời không khả dụng";
            message.textContent = payments.message || "Không tải được danh sách thanh toán";
            message.style.color = "red";
            return;
        }

        if (payments.length === 0) {
            paymentList.innerHTML = `<div class="empty-state"><h3>Chưa có thanh toán nào</h3><p>Dữ liệu sẽ hiển thị tại đây khi có booking.</p></div>`;
            paymentCount.textContent = "0 thanh toán";
            return;
        }

        paymentCount.textContent = `${payments.length} thanh toán`;

        paymentList.innerHTML = payments.map(payment => `
            <article class="card payment-admin-card">
                <div class="payment-admin-card__top">
                    <div>
                        <p class="car-card__eyebrow">Payment #${payment.id}</p>
                        <h3>${escapeHtml(payment.transactionCode)}</h3>
                    </div>
                    <span class="status-badge ${payment.status === "Paid" ? "status-badge--available" : "status-badge--unavailable"}">
                        ${escapeHtml(payment.status)}
                    </span>
                </div>

                <div class="payment-admin-card__meta">
                    <p><strong>Booking:</strong> #${payment.bookingId}</p>
                    <p><strong>Khách hàng:</strong> ${escapeHtml(payment.customerName)}</p>
                    <p><strong>Xe:</strong> ${escapeHtml(payment.carName)}</p>
                    <p><strong>Số tiền:</strong> ${formatMoney(payment.amount)} VND</p>
                    <p><strong>Nội dung CK:</strong> ${escapeHtml(payment.transferContent)}</p>
                    <p><strong>Ngày tạo:</strong> ${formatDate(payment.createdAt)}</p>
                    <p><strong>Đã chuyển lúc:</strong> ${formatDate(payment.transferredAt)}</p>
                </div>

                <div class="payment-admin-card__actions">
                    ${payment.status === "PendingConfirmation" ? `
                        <button
                            type="button"
                            class="action-button action-button--primary"
                            onclick="confirmPayment(${payment.id})">
                            Xác nhận thanh toán
                        </button>
                    ` : ""}
                </div>
            </article>
        `).join("");

        message.textContent = "";
    } catch (error) {
        paymentList.innerHTML = `<div class="empty-state"><h3>Lỗi máy chủ</h3><p>Hiện chưa thể tải thanh toán.</p></div>`;
        paymentCount.textContent = "Tạm thời không khả dụng";
        message.textContent = "Không thể kết nối đến máy chủ";
        message.style.color = "red";
        console.error(error);
    }
}

window.confirmPayment = async function (paymentId) {
    const token = getToken();

    const note = prompt("Nhập ghi chú xác nhận thanh toán:", "Đã đối soát chuyển khoản");
    if (note === null) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/payments/${paymentId}/confirm`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ note })
        });

        const text = await response.text();
        let result = {};

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Xác nhận thanh toán thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Xác nhận thanh toán thành công";
        message.style.color = "green";
        loadPayments();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
};

loadPayments();