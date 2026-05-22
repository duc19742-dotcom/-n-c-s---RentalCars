const bookingList = document.getElementById("bookingList");

function formatMoney(value) {
    return Number(value).toLocaleString("vi-VN");
}

async function loadMyBookings() {
    const token = localStorage.getItem("token");

    if (!token) {
        bookingList.innerHTML = "<p>Bạn cần đăng nhập trước.</p>";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/bookings/my`, {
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

        if (bookings.length === 0) {
            bookingList.innerHTML = "<p>Chưa có booking nào.</p>";
            return;
        }

        bookingList.innerHTML = bookings.map(booking => `
            <div class="card">
                <h3>Booking #${booking.id}</h3>
                <p><strong>Xe:</strong> ${booking.car ? `${booking.car.brand} ${booking.car.model}` : booking.carId}</p>
                <p><strong>Ngày nhận:</strong> ${new Date(booking.startDate).toLocaleDateString()}</p>
                <p><strong>Ngày trả:</strong> ${new Date(booking.endDate).toLocaleDateString()}</p>
                <p><strong>Tổng tiền:</strong> ${formatMoney(booking.totalPrice)} VND</p>
                <p><strong>Trạng thái:</strong> ${booking.status}</p>
                ${booking.status !== "Cancelled" ? `
                    <button type="button" class="action-button action-button--danger" onclick="cancelBooking(${booking.id})">Hủy booking</button>
                ` : ""}
            </div>
        `).join("");
    } catch (error) {
        bookingList.innerHTML = "<p>Lỗi máy chủ</p>";
        console.error(error);
    }
}

window.cancelBooking = async function (id) {
    const token = localStorage.getItem("token");

    if (!token) {
        alert("Bạn cần đăng nhập trước");
        return;
    }

    const confirmed = confirm(`Bạn có muốn hủy booking #${id} không?`);

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/bookings/${id}/cancel`, {
            method: "PUT",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            alert(result.message || `Hủy booking thất bại: ${response.status}`);
            return;
        }

        alert("Hủy booking thành công");
        loadMyBookings();
    } catch (error) {
        alert("Lỗi máy chủ");
        console.error(error);
    }
};

loadMyBookings();
