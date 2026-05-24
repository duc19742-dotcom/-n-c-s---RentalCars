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

        paymentList.innerHTML = `<div class="data-table-shell">
            <table class="data-table">
                <thead><tr><th>Mã</th><th>Booking / khách hàng</th><th>Xe</th><th>Số tiền</th><th>Nội dung chuyển khoản</th><th>Ngày tạo</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                <tbody>${payments.map(payment => `
                    <tr>
                        <td class="cell-title">#${payment.id}<small>${escapeHtml(payment.transactionCode)}</small></td>
                        <td>Booking #${payment.bookingId}<small>${escapeHtml(payment.customerName)}</small></td>
                        <td>${escapeHtml(payment.carName)}</td>
                        <td class="money-cell">${formatMoney(payment.amount)} VND</td>
                        <td>${escapeHtml(payment.transferContent)}</td>
                        <td>${formatDate(payment.createdAt)}</td>
                        <td><span class="table-status ${payment.status === "Paid" ? "table-status--success" : "table-status--warning"}">${escapeHtml(payment.status)}</span></td>
                        <td>${payment.status === "PendingConfirmation" ? `<button type="button" class="table-action table-action--success" onclick="confirmPayment(${payment.id})">Xác nhận</button>` : ""}</td>
                    </tr>`).join("")}
                </tbody>
            </table>
        </div>`;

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
