const bookingList = document.getElementById("bookingList");

function formatMoney(value) {
    return formatVnd(value);
}

function getStatusInfo(status) {
    if (status === "InProgress") return ["Đang thuê", "status-badge--warning"];
    if (status === "Completed") return ["Hoàn tất", "status-badge--success"];
    if (status === "Confirmed") return ["Đã xác nhận", "status-badge--success"];
    if (status === "Cancelled") return ["Đã hủy", "status-badge--danger"];
    return ["Đang chờ duyệt", "status-badge--warning"];
}

async function loadMyBookings() {
    const token = localStorage.getItem("token");
    if (!token) {
        bookingList.innerHTML =
            '<div class="empty-state"><h3>Bạn chưa đăng nhập</h3><p>Vui lòng đăng nhập để xem chuyến của bạn.</p></div>';
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/bookings/my`, {
            headers: { Authorization: `Bearer ${token}` },
        });
        const bookings = await response.json().catch(() => []);
        if (!response.ok) throw new Error();
        if (!bookings.length) {
            bookingList.innerHTML =
                '<div class="empty-state"><h3>Chưa có booking nào</h3><p>Hãy chọn một chiếc xe cho chuyến đi đầu tiên.</p></div>';
            return;
        }

        bookingList.innerHTML = bookings
            .map((booking) => {
                const [statusLabel, statusClass] = getStatusInfo(booking.status);
                return `
                <article class="card booking-admin-card">
                    <div class="booking-admin-card__top">
                        <div><p class="car-card__eyebrow">Booking #${booking.id}</p><h3>${booking.car ? `${escapeText(booking.car.brand)} ${escapeText(booking.car.model)}` : `Xe #${booking.carId}`}</h3></div>
                        <span class="status-badge ${statusClass}">${statusLabel}</span>
                    </div>
                    <div class="booking-admin-card__grid">
                        <p><strong>Ngày nhận:</strong> ${new Date(booking.startDate).toLocaleDateString("vi-VN")}</p>
                        <p><strong>Ngày trả:</strong> ${new Date(booking.endDate).toLocaleDateString("vi-VN")}</p>
                        <p><strong>Tổng tiền:</strong> ${formatMoney(booking.totalPrice)}</p>
                    </div>
                    ${booking.canCancel ? `<div class="car-card__actions"><button type="button" class="action-button action-button--danger" onclick="cancelBooking(${booking.id})">Hủy booking</button></div>` : ""}
                </article>`;
            })
            .join("");
    } catch (error) {
        bookingList.innerHTML =
            '<div class="empty-state"><h3>Không thể tải booking</h3><p>Vui lòng thử lại sau.</p></div>';
        console.error(error);
    }
}

window.cancelBooking = async (id) => {
    const token = localStorage.getItem("token");
    if (!token || !(await UI.confirm(`Booking #${id} sẽ bị hủy.`, { title: "Hủy booking", okText: "Hủy booking", danger: true }))) return;
    try {
        const response = await fetch(`${API_BASE_URL}/bookings/${id}/cancel`, {
            method: "PUT",
            headers: { Authorization: `Bearer ${token}` },
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            UI.toast(result.message || "Hủy booking thất bại.", "error");
            return;
        }
        loadMyBookings();
    } catch (error) {
        UI.toast("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
};

loadMyBookings();
