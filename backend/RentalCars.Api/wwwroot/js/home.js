const featuredCars = document.getElementById("featuredCars");

function formatPrice(price) {
    return Number(price).toLocaleString("vi-VN");
}

function getQuickFeatures(car) {
    const items = String(car.characteristics || "").split("\n").map(item => item.trim()).filter(Boolean);
    return items.length >= 3 ? items.slice(0, 3) : ["Số tự động", "5 - 7 chỗ", "Thuê theo ngày"];
}

function createFeaturedCard(car) {
    const isAvailable = String(car.status).toLowerCase() === "available";
    const statusLabel = isAvailable ? "Sẵn sàng đặt" : (car.status || "Đang cập nhật");
    return `
        <article class="card car-card car-card--showcase">
            <div class="car-card__media">
                <img src="${car.imageUrl || "https://placehold.co/800x520/e9f1f6/103c68?text=Rental+Cars"}" alt="${car.brand} ${car.model}" class="car-card__image">
                <span class="car-card__badge">${statusLabel}</span>
            </div>
            <div class="car-card__content">
                <p class="car-card__eyebrow">Mã xe #${car.id}</p>
                <h3>${car.brand} ${car.model}</h3>
                <div class="car-card__features">${getQuickFeatures(car).map(feature => `<span class="feature-pill">${feature}</span>`).join("")}</div>
                <p class="car-card__meta">${car.rentalLocation || "Địa điểm nhận xe đang được cập nhật"}</p>
                <div class="car-card__footer">
                    <div><p class="car-card__price-label">Giá mỗi ngày</p><p class="car-card__price">${formatPrice(car.pricePerDay)} VND</p></div>
                    <a class="action-link action-link--primary" href="./car-details.html?carId=${car.id}">Xem chi tiết</a>
                </div>
            </div>
        </article>`;
}

async function loadFeaturedCars() {
    try {
        const response = await fetch(`${API_BASE_URL}/cars`);
        const cars = await response.json();
        if (!response.ok) throw new Error();
        const topCars = cars.slice(0, 3);
        featuredCars.innerHTML = topCars.length
            ? topCars.map(createFeaturedCard).join("")
            : '<div class="empty-state"><h3>Chưa có xe nổi bật</h3><p>Dữ liệu xe sẽ được hiển thị tại đây.</p></div>';
    } catch (error) {
        featuredCars.innerHTML = '<div class="empty-state"><h3>Không thể tải xe nổi bật</h3><p>Vui lòng thử lại sau ít phút.</p></div>';
        console.error(error);
    }
}

loadFeaturedCars();
