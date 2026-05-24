const message = document.getElementById("message");

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

async function loadDashboard() {
    const token = localStorage.getItem("token");
    if (!token) { showMessage("Bạn cần đăng nhập trước.", "error"); return; }
    try {
        const response = await fetch(`${API_BASE_URL}/dashboard`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) { showMessage(result.message || `Không thể tải dữ liệu (${response.status}).`, "error"); return; }
        ["totalCars", "totalBookings", "totalUsers", "pendingBookings", "confirmedBookings", "cancelledBookings"]
            .forEach(key => { document.getElementById(key).textContent = result[key] ?? 0; });
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
}

loadDashboard();
