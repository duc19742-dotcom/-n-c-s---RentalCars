const carList = document.getElementById("carList");
const carCount = document.getElementById("carCount");
const carSearchInput = document.getElementById("carSearchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");

let allCars = [];

function formatPrice(price) {
    return Number(price).toLocaleString("vi-VN");
}

function getQuickFeatures(car) {
    const items = String(car.characteristics || "").split("\n").map(item => item.trim()).filter(Boolean);
    return items.length >= 3 ? items.slice(0, 3) : ["Số tự động", "5 - 7 chỗ", "Thuê theo ngày"];
}

function createCarCard(car) {
    const isAvailable = String(car.status).toLowerCase() === "available";
    const statusLabel = isAvailable ? "Sẵn sàng" : (car.status || "Đang cập nhật");
    return `
        <article class="card car-card car-card--showcase">
            <div class="car-card__media">
                <img src="${car.imageUrl || "https://placehold.co/800x520/e9f1f6/103c68?text=Rental+Cars"}" alt="${car.brand} ${car.model}" class="car-card__image">
                <span class="car-card__badge">${isAvailable ? "Sẵn sàng đặt" : statusLabel}</span>
            </div>
            <div class="car-card__content">
                <div class="car-card__top">
                    <div>
                    <p class="car-card__eyebrow">Mã xe #${car.id}</p>
                    <p class="car-card__meta">Biển số: ${car.licensePlate || "Đang cập nhật"}</p>
                    <h3>${car.brand} ${car.model}</h3>
                    </div>
                    <span class="status-badge ${isAvailable ? "status-badge--success" : "status-badge--warning"}">${statusLabel}</span>
                </div>
                <div class="car-card__features">${getQuickFeatures(car).map(feature => `<span class="feature-pill">${feature}</span>`).join("")}</div>
                <p class="car-card__meta">${car.rentalLocation || "Địa điểm nhận xe đang được cập nhật"}</p>
                <div class="car-card__footer">
                    <div><p class="car-card__price-label">Giá thuê mỗi ngày</p><p class="car-card__price">${formatPrice(car.pricePerDay)} VND</p></div>
                    <a class="action-link action-link--primary" href="./car-details.html?carId=${car.id}">Xem chi tiết</a>
                </div>
            </div>
        </article>`;
}

function normalizeText(value) {
    return String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

function getSearchText(car) {
    return normalizeText([
        car.brand,
        car.model,
        car.licensePlate,
        car.rentalLocation,
        car.characteristics
    ].join(" "));
}

function renderCars(cars, keyword = "") {
    if (!cars.length) {
        carCount.textContent = keyword
            ? `Không tìm thấy xe phù hợp với "${keyword}"`
            : "0 xe";

        carList.innerHTML = `
            <div class="empty-state">
                <h3>Không tìm thấy xe phù hợp</h3>
                <p>Hãy thử nhập tên xe, hãng xe hoặc địa điểm khác.</p>
            </div>`;
        return;
    }

    carCount.textContent = keyword
        ? `${cars.length} xe phù hợp với "${keyword}"`
        : `${cars.length} xe đang sẵn sàng để bạn tham khảo`;

    carList.innerHTML = cars.map(createCarCard).join("");
}

function filterCars() {
    const keyword = carSearchInput.value.trim();
    const normalizedKeyword = normalizeText(keyword);

    const filteredCars = normalizedKeyword
        ? allCars.filter(car => getSearchText(car).includes(normalizedKeyword))
        : allCars;

    clearSearchBtn.hidden = !keyword;
    renderCars(filteredCars, keyword);
}

carSearchInput.addEventListener("input", filterCars);

clearSearchBtn.addEventListener("click", function () {
    carSearchInput.value = "";
    clearSearchBtn.hidden = true;
    renderCars(allCars);
    carSearchInput.focus();
});

async function loadCars() {
    try {
        const response = await fetch(`${API_BASE_URL}/cars`);
        const cars = await response.json();
        if (!response.ok) throw new Error();
        
        allCars = cars;
        renderCars(allCars);
    } catch (error) {
        carCount.textContent = "Tạm thời không khả dụng";
        carList.innerHTML = '<div class="empty-state"><h3>Không thể tải danh sách xe</h3><p>Vui lòng thử lại sau ít phút.</p></div>';
        console.error(error);
    }
}

loadCars();
