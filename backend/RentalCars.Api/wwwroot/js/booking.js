const bookingForm = document.getElementById("bookingForm");
const message = document.getElementById("message");
const bookingAction = document.getElementById("bookingAction");
const params = new URLSearchParams(window.location.search);
const carIdFromUrl = params.get("carId");

if (carIdFromUrl) {
    document.getElementById("carId").value = carIdFromUrl;
}

function showBookingMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

function clearBookingAction() {
    bookingAction.innerHTML = "";
}

function renderDriverLicenseAction() {
    bookingAction.innerHTML = `
        <div class="notice-card">
            <strong>Bạn chưa đủ điều kiện đặt xe.</strong>
            <p>Hãy gửi giấy phép lái xe và chờ nhân viên duyệt để tiếp tục.</p>
            <a href="./account.html#driver-license-section" class="action-link action-link--primary">Xác minh giấy phép lái xe</a>
        </div>`;
}

function requiresDriverLicense(messageText) {
    const value = String(messageText || "").toLowerCase();
    return value.includes("giấy phép lái xe") || value.includes("giay phep lai xe") || value.includes("gplx");
}

bookingForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearBookingAction();

    const token = localStorage.getItem("token");
    if (!token) {
        showBookingMessage("Bạn cần đăng nhập trước khi đặt xe.", "error");
        return;
    }

    const carId = Number(document.getElementById("carId").value);
    const startDate = document.getElementById("startDate").value;
    const endDate = document.getElementById("endDate").value;
    const today = new Date().toISOString().split("T")[0];

    if (carId <= 0) {
        showBookingMessage("Mã xe không hợp lệ.", "error");
        return;
    }
    if (!startDate || !endDate) {
        showBookingMessage("Vui lòng chọn ngày nhận và ngày trả xe.", "error");
        return;
    }
    if (startDate < today) {
        showBookingMessage("Ngày nhận xe phải từ hôm nay trở đi.", "error");
        return;
    }
    if (endDate <= startDate) {
        showBookingMessage("Ngày trả xe phải sau ngày nhận xe.", "error");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/bookings`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ carId, startDate, endDate }),
        });
        const result = await response.json().catch(() => ({}));
        const responseMessage = result.message || "";

        if (!response.ok) {
            showBookingMessage(responseMessage || `Đặt xe thất bại (${response.status}).`, "error");
            if (requiresDriverLicense(responseMessage)) renderDriverLicenseAction();
            return;
        }

        showBookingMessage("Tạo booking thành công. Đang chuyển đến trang thanh toán...", "success");
        setTimeout(() => {
            window.location.href = `./payment.html?bookingId=${result.id}`;
        }, 800);
    } catch (error) {
        showBookingMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
});
