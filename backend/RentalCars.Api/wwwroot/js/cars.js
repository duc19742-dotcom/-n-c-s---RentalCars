const carList = document.getElementById("carList");
const carCount = document.getElementById("carCount");

function formatPrice(price) {
    return Number(price).toLocaleString("vi-VN");
}

function splitLines(text) {
    if (!text) {
        return [];
    }

    return text
        .split("\n")
        .map(item => item.trim())
        .filter(item => item !== "");
}

function getQuickFeatures(car) {
    const characteristics = splitLines(car.characteristics);

    if (characteristics.length >= 3) {
        return characteristics.slice(0, 3);
    }

    return ["Số tự động", "5 - 7 chỗ", "Thuê theo ngày"];
}

async function loadCars() {
    try {
        const response = await fetch(`${API_BASE_URL}/cars`);
        const cars = await response.json();

        if (!response.ok) {
            carList.innerHTML = `
                <div class="empty-state">
                    <h3>Không tải được danh sách xe</h3>
                    <p>Vui lòng tải lại trang sau ít phút nữa.</p>
                </div>
            `;
            carCount.textContent = "Tạm thời không khả dụng";
            return;
        }

        if (cars.length === 0) {
            carList.innerHTML = `
                <div class="empty-state">
                    <h3>Chưa có xe nào</h3>
                    <p>Khi thêm xe từ trang quản trị, danh sách sẽ hiện tại đây.</p>
                </div>
            `;
            carCount.textContent = "0 xe";
            return;
        }

        carCount.textContent = `${cars.length} xe đang sẵn sàng để bạn tham khảo`;

        carList.innerHTML = cars.map(car => {
            const isAvailable = String(car.status).toLowerCase() === "available";
            const quickFeatures = getQuickFeatures(car);

            return `
                <article class="card car-card car-card--showcase">
                    <div class="car-card__media">
                        <img
                            src="${car.imageUrl || "https://placehold.co/800x520/eef3f8/1f2937?text=Rental+Car"}"
                            alt="${car.brand} ${car.model}"
                            class="car-card__image"
                        >
                        <span class="car-card__badge">${isAvailable ? "Sẵn sàng đặt" : car.status}</span>
                    </div>

                    <div class="car-card__content">
                        <div class="car-card__top">
                            <div>
                                <p class="car-card__eyebrow">Mã xe #${car.id}</p>
                                <h3>${car.brand} ${car.model}</h3>
                            </div>

                            <span class="status-badge ${isAvailable ? "status-badge--available" : "status-badge--unavailable"}">
                                ${car.status}
                            </span>
                        </div>

                        <div class="car-card__features">
                            ${quickFeatures.map(feature => `<span class="feature-pill">${feature}</span>`).join("")}
                        </div>

                        <p class="car-card__meta">
                            ${car.rentalLocation || "Địa điểm nhận xe đang được cập nhật"}
                        </p>

                        <div class="car-card__footer">
                            <div>
                                <p class="car-card__price-label">Giá thuê mỗi ngày</p>
                                <p class="car-card__price">${formatPrice(car.pricePerDay)} VND</p>
                            </div>

                            <div class="car-card__actions">
                                <a class="action-link action-link--primary" href="./car-details.html?carId=${car.id}">
                                    Xem chi tiết
                                </a>
                            </div>
                        </div>
                    </div>
                </article>
            `;
        }).join("");
    } catch (error) {
        carList.innerHTML = `
            <div class="empty-state">
                <h3>Lỗi máy chủ</h3>
                <p>Hiện chưa thể tải danh sách xe vào lúc này.</p>
            </div>
        `;
        carCount.textContent = "Tạm thời không khả dụng";
        console.error(error);
    }
}

loadCars();
