const adminBookingList = document.getElementById("adminBookingList");
const message = document.getElementById("message");

function getToken() {
    return localStorage.getItem("token");
}

function formatMoney(value) {
    return Number(value).toLocaleString("vi-VN");
}

async function loadAdminBookings() {
    const token = getToken();

    if (!token) {
        adminBookingList.innerHTML = "<p>Bạn cần đăng nhập trước.</p>";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/bookings`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        let bookings = [];
        const text = await response.text();

        if (text) {
            bookings = JSON.parse(text);
        }

        if (!response.ok) {
            adminBookingList.innerHTML = `<p>Không thể tải booking: ${response.status}</p>`;
            return;
        }

        if (bookings.length === 0) {
            adminBookingList.innerHTML = "<p>Chưa có booking nào.</p>";
            return;
        }

        adminBookingList.innerHTML = bookings.map(booking => `
            <article class="card booking-admin-card">
                <div class="booking-admin-card__top">
                    <div>
                        <p class="car-card__eyebrow">Booking #${booking.id}</p>
                        <h3>${booking.car ? `${booking.car.brand} ${booking.car.model}` : `Xe #${booking.carId}`}</h3>
                    </div>
                    <span class="status-badge ${booking.status === "Confirmed" ? "status-badge--available" : booking.status === "Cancelled" ? "status-badge--unavailable" : ""}">
                        ${booking.status}
                    </span>
                </div>

                <div class="booking-admin-card__grid">
                    <p><strong>Mã người dùng:</strong> ${booking.userId}</p>
                    <p><strong>Ngày nhận:</strong> ${new Date(booking.startDate).toLocaleDateString("vi-VN")}</p>
                    <p><strong>Ngày trả:</strong> ${new Date(booking.endDate).toLocaleDateString("vi-VN")}</p>
                    <p><strong>Tổng tiền:</strong> ${formatMoney(booking.totalPrice)} VND</p>
                </div>

                <div class="car-card__actions">
                    ${booking.status === "Pending" ? `
                        <button type="button" class="action-button action-button--primary" onclick="updateBookingStatus(${booking.id}, 'Confirmed')">Xác nhận</button>
                        <button type="button" class="action-button action-button--danger" onclick="updateBookingStatus(${booking.id}, 'Cancelled')">Từ chối</button>
                    ` : ""}
                </div>
            </article>
        `).join("");
    } catch (error) {
        adminBookingList.innerHTML = "<p>Lỗi máy chủ</p>";
        console.error(error);
    }
}

window.updateBookingStatus = async function (id, status) {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/bookings/${id}/status`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ status })
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || `Cập nhật thất bại: ${response.status}`;
            message.style.color = "red";
            return;
        }

        message.textContent = `Booking #${id} đã được cập nhật thành ${status}`;
        message.style.color = "green";
        loadAdminBookings();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
};

loadAdminBookings();
