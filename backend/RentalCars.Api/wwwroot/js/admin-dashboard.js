const message = document.getElementById("message");

async function loadDashboard() {
    const token = localStorage.getItem("token");

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/dashboard`, {
            method: "GET",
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
            message.textContent = result.message || `Lỗi: ${response.status}`;
            message.style.color = "red";
            return;
        }

        document.getElementById("totalCars").textContent = result.totalCars;
        document.getElementById("totalBookings").textContent = result.totalBookings;
        document.getElementById("totalUsers").textContent = result.totalUsers;
        document.getElementById("pendingBookings").textContent = result.pendingBookings;
        document.getElementById("confirmedBookings").textContent = result.confirmedBookings;
        document.getElementById("cancelledBookings").textContent = result.cancelledBookings;
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
}

loadDashboard();
