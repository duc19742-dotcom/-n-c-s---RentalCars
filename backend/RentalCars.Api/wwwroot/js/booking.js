const bookingForm = document.getElementById("bookingForm");
const message = document.getElementById("message");

const params = new URLSearchParams(window.location.search);
const carIdFromUrl = params.get("carId");

if (carIdFromUrl) {
    document.getElementById("carId").value = carIdFromUrl;
}

bookingForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const token = localStorage.getItem("token");

    if (!token) {
        message.textContent = "Ban can dang nhap truoc";
        message.style.color = "red";
        return;
    }

    const carId = Number(document.getElementById("carId").value);
    const startDate = document.getElementById("startDate").value;
    const endDate = document.getElementById("endDate").value;
    const today = new Date().toISOString().split("T")[0];

    if (carId <= 0) {
        message.textContent = "Ma xe phai lon hon 0";
        message.style.color = "red";
        return;
    }

    if (!startDate || !endDate) {
        message.textContent = "Vui long chon ngay nhan va ngay tra xe";
        message.style.color = "red";
        return;
    }

    if (startDate < today) {
        message.textContent = "Ngay nhan xe phai tu hom nay tro di";
        message.style.color = "red";
        return;
    }

    if (endDate <= startDate) {
        message.textContent = "Ngay tra xe phai lon hon ngay nhan xe";
        message.style.color = "red";
        return;
    }

    const bookingData = {
        carId,
        startDate,
        endDate
    };

    try {
        const response = await fetch(`${API_BASE_URL}/bookings`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(bookingData)
        });

        const text = await response.text();
        let result = {};

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || `Dat xe that bai: ${response.status}`;
            message.style.color = "red";
            return;
        }

        message.textContent = "Tao booking thanh cong, dang chuyen den trang thanh toan";
        message.style.color = "green";

        setTimeout(() => {
            window.location.href = `./payment.html?bookingId=${result.id}`;
        }, 800);
    } catch (error) {
        message.textContent = "Loi may chu";
        message.style.color = "red";
        console.error(error);
    }
});
