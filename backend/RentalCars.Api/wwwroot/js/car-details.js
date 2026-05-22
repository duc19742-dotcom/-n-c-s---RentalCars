const carDetail = document.getElementById("carDetail");

function getCarIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get("carId");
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

function renderList(items) {
    if (items.length === 0) {
        return `<p class="detail-empty">Chưa có thông tin</p>`;
    }

    return `
        <div class="detail-feature-grid">
            ${items.map(item => `<div class="detail-feature">${item}</div>`).join("")}
        </div>
    `;
}

function buildGallery(imageUrl, carName) {
    const mainImage = imageUrl || "https://placehold.co/1200x780/eef3f8/1f2937?text=Rental+Car";

    return `
        <div class="detail-gallery">
            <img src="${mainImage}" alt="${carName}" class="detail-gallery__main">

            <div class="detail-gallery__rail">
                <img src="${mainImage}" alt="${carName}" class="detail-gallery__thumb">
                <img src="${mainImage}" alt="${carName}" class="detail-gallery__thumb">
                <div class="detail-gallery__thumb detail-gallery__thumb--more">
                    <span>Xem ảnh lớn</span>
                </div>
            </div>
        </div>
    `;
}

async function loadCarDetail() {
    const carId = getCarIdFromUrl();

    if (!carId) {
        carDetail.innerHTML = `
            <div class="empty-state">
                <h3>Không tìm thấy xe</h3>
                <p>Trang chi tiết chưa thể tải vì URL đang thiếu carId.</p>
            </div>
        `;
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/cars/${carId}`);
        const car = await response.json();

        if (!response.ok) {
            carDetail.innerHTML = `
                <div class="empty-state">
                    <h3>Không tải được chi tiết xe</h3>
                    <p>${car.message || "Xe này không tồn tại hoặc đã bị xóa."}</p>
                </div>
            `;
            return;
        }

        const carName = `${car.brand} ${car.model}`;
        const isAvailable = String(car.status).toLowerCase() === "available";
        const characteristics = splitLines(car.characteristics);
        const amenities = splitLines(car.amenities);
        const policies = splitLines(car.policies);
        const quickChips = characteristics.slice(0, 4);

        carDetail.innerHTML = `
            <section class="detail-shell">
                <nav class="detail-topnav">
                    <a href="#detail-characteristics">Đặc điểm</a>
                    <a href="#detail-description">Mô tả</a>
                    <a href="#detail-amenities">Tiện nghi</a>
                    <a href="#detail-policies">Chính sách</a>
                    <a href="#detail-location">Vị trí xe</a>
                </nav>

                <section class="detail-hero">
                    ${buildGallery(car.imageUrl, carName)}

                    <div class="detail-summary">
                        <p class="eyebrow">Chi tiết xe</p>
                        <h1>${carName}</h1>
                        <p class="detail-location">${car.rentalLocation || "Địa điểm nhận xe đang được cập nhật"}</p>

                        <div class="detail-summary__meta">
                            <span class="status-badge ${isAvailable ? "status-badge--available" : "status-badge--unavailable"}">
                                ${car.status}
                            </span>
                            <span class="detail-summary__id">Mã xe #${car.id}</span>
                        </div>

                        <div class="detail-summary__chips">
                            ${quickChips.length > 0
                                ? quickChips.map(item => `<span class="feature-pill">${item}</span>`).join("")
                                : `<span class="feature-pill">Thuê theo ngày</span>`}
                        </div>
                    </div>
                </section>

                <section class="detail-layout">
                    <div class="detail-main">
                        <section class="detail-section" id="detail-characteristics">
                            <h2>Đặc điểm</h2>
                            ${renderList(characteristics)}
                        </section>

                        <section class="detail-section" id="detail-description">
                            <h2>Mô tả</h2>
                            <p class="detail-description">${car.description || "Xe này chưa có mô tả chi tiết."}</p>
                        </section>

                        <section class="detail-section" id="detail-amenities">
                            <h2>Tiện nghi</h2>
                            ${renderList(amenities)}
                        </section>

                        <section class="detail-section" id="detail-policies">
                            <h2>Chính sách</h2>
                            ${renderList(policies)}
                        </section>
                    </div>

                    <aside class="detail-side">
                        <section class="detail-booking">
                            <p class="car-card__price-label">Giá thuê mỗi ngày</p>
                            <p class="detail-price">${Number(car.pricePerDay).toLocaleString("vi-VN")} VND</p>

                            <div class="detail-booking__stack">
                                <div class="detail-booking__row">
                                    <span>Trạng thái</span>
                                    <strong>${car.status}</strong>
                                </div>
                                <div class="detail-booking__row">
                                    <span>Nhận xe tại</span>
                                    <strong>${car.rentalLocation || "Đang cập nhật"}</strong>
                                </div>
                            </div>

                            <a class="action-link action-link--primary detail-book-button" href="./booking.html?carId=${car.id}">
                                Đặt xe ngay
                            </a>
                        </section>

                        <section class="detail-panel" id="detail-location">
                            <h3>Địa chỉ thuê xe</h3>
                            <p>${car.rentalLocation || "Địa chỉ thuê xe chưa được cập nhật."}</p>
                        </section>

                        <section class="detail-panel">
                            <h3>Thông tin nhanh</h3>
                            <p><strong>Hãng xe:</strong> ${car.brand}</p>
                            <p><strong>Dòng xe:</strong> ${car.model}</p>
                            <p><strong>Mã xe:</strong> ${car.id}</p>
                            <p><strong>Trạng thái:</strong> ${car.status}</p>
                        </section>
                    </aside>
                </section>
            </section>
        `;
    } catch (error) {
        carDetail.innerHTML = `
            <div class="empty-state">
                <h3>Lỗi máy chủ</h3>
                <p>Hiện chưa thể tải chi tiết xe vào lúc này.</p>
            </div>
        `;
        console.error(error);
    }
}

loadCarDetail();
