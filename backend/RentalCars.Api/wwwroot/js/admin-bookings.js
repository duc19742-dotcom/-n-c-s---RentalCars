const adminBookingList = document.getElementById("adminBookingList");
const message = document.getElementById("message");

function getToken() { return localStorage.getItem("token"); }
function formatMoney(value) { return Number(value).toLocaleString("vi-VN"); }
function showMessage(text, type) { message.textContent = text; message.className = `form-message form-message--${type}`; }
function getStatus(status) {
    if (status === "Confirmed") return ["Đã xác nhận", "status-badge--success"];
    if (status === "Cancelled") return ["Đã hủy", "status-badge--danger"];
    return ["Chờ duyệt", "status-badge--warning"];
}

async function loadAdminBookings() {
    if (!getToken()) { showMessage("Bạn cần đăng nhập trước.", "error"); return; }
    try {
        const response = await fetch(`${API_BASE_URL}/bookings`, { headers: { "Authorization": `Bearer ${getToken()}` } });
        const bookings = await response.json().catch(() => []);
        if (!response.ok) throw new Error();
        if (!bookings.length) {
            adminBookingList.innerHTML = '<div class="empty-state"><h3>Chưa có booking nào</h3><p>Yêu cầu mới sẽ xuất hiện tại đây.</p></div>';
            return;
        }
        adminBookingList.innerHTML = bookings.map(booking => {
            const [label, badge] = getStatus(booking.status);
            return `<article class="card booking-admin-card">
            <div class="booking-admin-card__top">
        <div>
            <p class="car-card__eyebrow">Booking #${booking.id}</p>
            <h3>${booking.car ? `${booking.car.brand} ${booking.car.model}` : `Xe #${booking.carId}`}</h3>
        </div>

        <div class="booking-admin-card__tools">
            <span class="status-badge ${badge}">${label}</span>

            ${booking.status === "Cancelled" ? `
                <button
                    type="button"
                    class="booking-delete-button"
                    title="Xóa booking"
                    onclick="deleteBooking(${booking.id})">
                    &times;
                </button>
            ` : ""}
        </div>
    </div>
        <div class="booking-admin-card__section">
        <p class="booking-admin-card__label">Thông tin khách hàng</p>

        <div class="booking-admin-card__grid">
            <p><strong>Họ và tên:</strong> ${booking.user?.fullName || "Chưa cập nhật"}</p>
            <p><strong>Số điện thoại:</strong> ${booking.user?.phoneNumber || "Chưa cập nhật"}</p>
            <p><strong>Email:</strong> ${booking.user?.email || "Chưa cập nhật"}</p>
            <p><strong>Mã người dùng:</strong> #${booking.userId}</p>
        </div>
    </div>

    <div class="booking-admin-card__section">
        <p class="booking-admin-card__label">Thông tin chuyến đi</p>

        <div class="booking-admin-card__grid">
            <p><strong>Ngày nhận:</strong> ${new Date(booking.startDate).toLocaleDateString("vi-VN")}</p>
            <p><strong>Ngày trả:</strong> ${new Date(booking.endDate).toLocaleDateString("vi-VN")}</p>
            <p><strong>Tổng tiền:</strong> ${formatMoney(booking.totalPrice)} VND</p>
            <p>
                <strong>Nhận xe:</strong>
                ${booking.pickupMethod === "Delivery" ? "Giao xe tận nơi" : "Khách tự đến nhận"}
            </p>
        </div>

        ${booking.pickupMethod === "Delivery" ? `
            <p class="booking-delivery-address">
                <strong>Địa chỉ giao xe:</strong> ${booking.deliveryAddress || "Chưa cập nhật"}
            </p>
        ` : ""}
    </div>



                ${booking.status === "Pending" ? `<div class="car-card__actions"><button type="button" class="action-button action-button--primary" onclick="updateBookingStatus(${booking.id}, 'Confirmed')">Xác nhận</button><button type="button" class="action-button action-button--danger" onclick="updateBookingStatus(${booking.id}, 'Cancelled')">Từ chối</button></div>` : ""}
            </article>`;
        }).join("");
    } catch (error) {
        adminBookingList.innerHTML = '<div class="empty-state"><h3>Không thể tải booking</h3><p>Vui lòng thử lại sau.</p></div>';
    }
}

window.updateBookingStatus = async (id, status) => {
    try {
        const response = await fetch(`${API_BASE_URL}/bookings/${id}/status`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${getToken()}` },
            body: JSON.stringify({ status })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) { showMessage(result.message || "Cập nhật thất bại.", "error"); return; }
        showMessage(`Booking #${id} đã được cập nhật.`, "success");
        loadAdminBookings();
    } catch (error) { showMessage("Không thể kết nối đến máy chủ.", "error"); }
};

window.deleteBooking = async function (id) {
    const confirmed = confirm(`Bạn có chắc muốn xóa booking #${id} không?`);

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/bookings/${id}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${getToken()}`
            }
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            showMessage(result.message || "Xóa booking thất bại.", "error");
            return;
        }

        showMessage(result.message || "Xóa booking thành công.", "success");
        loadAdminBookings();
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
};

loadAdminBookings();
