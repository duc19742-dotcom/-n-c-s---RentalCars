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
        adminBookingList.innerHTML = `<div class="data-table-shell">
            <table class="data-table data-table--bookings">
                <thead>
                    <tr>
                        <th>Mã</th>
                        <th>Xe thuê</th>
                        <th>Khách hàng</th>
                        <th>Thời gian thuê</th>
                        <th>Giao nhận</th>
                        <th>Tổng tiền</th>
                        <th>Trạng thái</th>
                        <th>Thao tác</th>
                    </tr>
                </thead>
                <tbody>${bookings.map(booking => {
            const [label, badge] = getStatus(booking.status);
            const method = booking.pickupMethod === "Delivery" ? "Giao tận nơi" : "Tại điểm nhận";
            const address = booking.pickupMethod === "Delivery" ? booking.deliveryAddress || "Chưa cập nhật" : "";
            return `<tr>
                <td class="cell-title">#${booking.id}</td>
                <td class="cell-title">${booking.car ? `${booking.car.brand} ${booking.car.model}` : `Xe #${booking.carId}`}</td>
                <td>
                    <strong>${booking.user?.fullName || "Chưa cập nhật"}</strong>
                    <small>${booking.user?.phoneNumber || booking.user?.email || `User #${booking.userId}`}</small>
                </td>
                <td>
                    ${new Date(booking.startDate).toLocaleDateString("vi-VN")}
                    <small>đến ${new Date(booking.endDate).toLocaleDateString("vi-VN")}</small>
                </td>
                <td>${method}${address ? `<small>${address}</small>` : ""}</td>
                <td class="money-cell">${formatMoney(booking.totalPrice)} VND</td>
                <td><span class="status-badge ${badge}">${label}</span></td>
                <td class="table-actions">
                    ${booking.status === "Pending" ? `<button type="button" class="table-action table-action--success" onclick="updateBookingStatus(${booking.id}, 'Confirmed')">Duyệt</button><button type="button" class="table-action table-action--danger" onclick="updateBookingStatus(${booking.id}, 'Cancelled')">Từ chối</button>` : ""}
                    ${booking.status === "Cancelled" ? `<button type="button" class="table-action table-action--danger" onclick="deleteBooking(${booking.id})">Xóa</button>` : ""}
                </td>
            </tr>`;
        }).join("")}</tbody>
            </table>
        </div>`;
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
