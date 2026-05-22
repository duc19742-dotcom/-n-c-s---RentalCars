const featuredCars = document.getElementById("featuredCars");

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

async function loadFeaturedCars() {
    try {
        const response = await fetch(`${API_BASE_URL}/cars`);
        const cars = await response.json();

        if (!response.ok) {
            featuredCars.innerHTML = `
                <div class="empty-state">
                    <h3>Không tải được xe nổi bật</h3>
                    <p>Vui lòng thử lại sau ít phút.</p>
                </div>
            `;
            return;
        }

        const topCars = cars.slice(0, 3);

        if (topCars.length === 0) {
            featuredCars.innerHTML = `
                <div class="empty-state">
                    <h3>Chưa có xe nổi bật</h3>
                    <p>Khi có dữ liệu xe, khu vực này sẽ hiển thị tại đây.</p>
                </div>
            `;
            return;
        }

        featuredCars.innerHTML = topCars.map(car => {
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
        featuredCars.innerHTML = `
            <div class="empty-state">
                <h3>Lỗi máy chủ</h3>
                <p>Hiện chưa thể tải xe nổi bật vào lúc này.</p>
            </div>
        `;
        console.error(error);
    }
}

loadFeaturedCars();
