const carDetail = document.getElementById("carDetail");

function getCarIdFromUrl() {
    return new URLSearchParams(window.location.search).get("carId");
}

function splitLines(text) {
    return String(text || "")
        .split("\n")
        .map((item) => item.trim())
        .filter((item) => item !== "");
}

function renderList(items) {
    if (items.length === 0) return '<p class="muted">Chưa có thông tin.</p>';
    return `<ul class="dlist">${items.map((item) => `<li>${escapeText(item)}</li>`).join("")}</ul>`;
}

function emptyState(title, text) {
    return `<div class="empty"><h1 class="h3">${title}</h1><p>${text}</p></div>`;
}

// Giữ lại bộ lọc khi quay về danh sách.
(function keepListQuery() {
    const back = document.getElementById("backToList");
    if (back && document.referrer.includes("/cars.html")) back.href = document.referrer;
})();

// Hiện ngay ảnh đã bấm ở trang danh sách để ảnh chuyển tiếp mượt sang trang này.
(function showTransitionImage() {
    try {
        const saved = JSON.parse(sessionStorage.getItem("vt-car") || "null");
        if (!saved || String(saved.id) !== String(getCarIdFromUrl())) return;
        const src = safeImageUrl(saved.src);
        if (src)
            carDetail.innerHTML = `<div class="gallery single"><div class="gallery-main"><img src="${src}" alt="${escapeText(saved.alt)}"></div></div>`;
    } catch {
        /* Không có ảnh chuyển tiếp: trang tải bình thường. */
    }
})();

function buildGallery(car, carName) {
    const images = car.images?.length
        ? [...car.images].sort((a, b) => a.sortOrder - b.sortOrder).map((item) => item.imageUrl)
        : [car.imageUrl || "/images/car-placeholder.svg"];
    const thumbs = images.slice(0, 4);
    window.changeMainCarImage = function (url, thumbnail) {
        document.getElementById("mainCarImage").src = url;
        document.querySelectorAll(".gallery-thumbs button").forEach((item) => item.classList.remove("is-active"));
        thumbnail.classList.add("is-active");
    };
    return `
        <div class="gallery${thumbs.length > 1 ? "" : " single"}">
            <div class="gallery-main"><img id="mainCarImage" src="${safeImageUrl(images[0])}" alt="${carName}"></div>
            ${
                thumbs.length > 1
                    ? `<div class="gallery-thumbs n${thumbs.length}">${thumbs
                          .map(
                              (url, index) =>
                                  `<button type="button" class="${index === 0 ? "is-active" : ""}" aria-label="Xem ảnh ${index + 1}" onclick="changeMainCarImage('${safeImageUrl(url)}', this)"><img src="${safeImageUrl(url)}" alt="" loading="lazy"></button>`,
                          )
                          .join("")}</div>`
                    : ""
            }
        </div>`;
}

function buildSpecs(car) {
    const specs = [
        car.seats ? [SiteIcons.seat, "Số chỗ", `${car.seats} chỗ`] : null,
        car.transmission ? [SiteIcons.gear, "Hộp số", SiteFormat.transmission(car.transmission)] : null,
        car.fuelType ? [SiteIcons.fuel, "Nhiên liệu", SiteFormat.fuel(car.fuelType)] : null,
        car.licensePlate ? [SiteIcons.plate, "Biển số", car.licensePlate] : null,
    ].filter(Boolean);
    return `<div class="specs">${specs
        .map(([icon, label, value]) => `<div class="spec"><span>${icon} ${label}</span><b>${escapeText(value)}</b></div>`)
        .join("")}</div>`;
}

async function loadCarDetail() {
    const carId = getCarIdFromUrl();
    if (!carId) {
        carDetail.innerHTML = emptyState("Không tìm thấy xe", "Đường dẫn đang thiếu mã xe. Hãy chọn xe từ danh sách.");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/cars/${encodeURIComponent(carId)}`);
        const car = await response.json();

        if (!response.ok) {
            carDetail.innerHTML = emptyState("Không tải được chi tiết xe", escapeText(car.message) || "Xe này không tồn tại hoặc đã ngừng cho thuê.");
            return;
        }

        const carName = `${escapeText(car.brand)} ${escapeText(car.model)}`;
        const isAvailable = String(car.status).toLowerCase() === "available";
        const location = escapeText(car.rentalLocation) || "Địa điểm nhận xe đang được cập nhật";
        const price = SiteFormat.money(car.pricePerDay);
        document.title = `${car.brand} ${car.model} — Rental Cars`;

        carDetail.innerHTML = `
            ${buildGallery(car, carName)}
            <div class="detail">
                <div>
                    <h1 class="detail-title" data-split>${carName}${car.year ? ` · ${Number(car.year)}` : ""}</h1>
                    <p class="detail-loc">${location}${isAvailable ? "" : " · <strong>Tạm ngừng cho thuê</strong>"}</p>
                    ${buildSpecs(car)}
                    <section class="dsec" id="hostSection" hidden><h2>Chủ xe</h2><div class="host-card" id="hostCard"></div></section>
                    <section class="dsec" data-reveal><h2>Giới thiệu</h2><p>${escapeText(car.description) || "Chủ xe chưa viết mô tả cho xe này."}</p></section>
                    <section class="dsec" data-reveal><h2>Đặc điểm</h2>${renderList(splitLines(car.characteristics))}</section>
                    <section class="dsec" data-reveal><h2>Tiện nghi</h2>${renderList(splitLines(car.amenities))}</section>
                    <section class="dsec" data-reveal><h2>Chính sách của chủ xe</h2>${renderList(splitLines(car.policies))}</section>
                    <section class="dsec" data-reveal id="detail-location"><h2>Nhận xe tại</h2><p>${location}</p>
                        <p class="muted" style="margin-top:8px">Bảo đảm ${SiteFormat.money(car.securityDeposit)}${car.dailyKmLimit ? ` · tối đa ${Number(car.dailyKmLimit)} km/ngày, vượt ${SiteFormat.money(car.extraKmPrice)}/km` : ""}</p>
                    </section>
                </div>

                <aside class="booking" id="booking">
                    <p class="price"><strong>${price}</strong><span>/ ngày${car.weekendPrice && Number(car.weekendPrice) !== Number(car.pricePerDay) ? ` · cuối tuần ${SiteFormat.money(car.weekendPrice)}` : ""}</span></p>
                    <form id="detailBookingForm">
                        <div class="dates">
                            <label for="detailStartDate">Nhận xe<input id="detailStartDate" type="datetime-local" required></label>
                            <label for="detailEndDate">Trả xe<input id="detailEndDate" type="datetime-local" required></label>
                        </div>
                        <div class="pick">
                            <p class="pick-title">Giao nhận xe</p>
                            <label>
                                <input type="radio" name="pickupMethod" value="AtLocation" checked>
                                <span><strong>Tự đến nhận xe</strong><small>${location}</small></span>
                                <em>Miễn phí</em>
                            </label>
                            <label>
                                <input type="radio" name="pickupMethod" value="Delivery">
                                <span><strong>Giao xe tận nơi</strong><small>Chủ xe giao đến địa chỉ của bạn</small></span>
                                <em>Có phí</em>
                            </label>
                            <div id="deliveryAddressGroup" class="field" hidden>
                                <label for="deliveryAddress">Địa chỉ giao xe</label>
                                <textarea id="deliveryAddress" rows="3" placeholder="Số nhà, đường, phường/xã, quận/huyện"></textarea>
                            </div>
                        </div>
                        <div class="sum">
                            <div><span>Đơn giá</span><strong>${price}/ngày</strong></div>
                            <div><span>Số ngày thuê</span><strong id="rentalDays">—</strong></div>
                            <div><span>Phí giao xe</span><strong id="deliveryFee">0đ</strong></div>
                            <div class="total"><span>Tổng tiền</span><strong id="rentalTotal">—</strong></div>
                        </div>
                        <button type="submit" class="detail-book-submit">Đặt xe</button>
                        <p id="detailBookingMessage" class="form-message" role="status"></p>
                    </form>
                </aside>
            </div>
            <div class="book-bar">
                <div><strong>${price}</strong> <span>/ ngày</span></div>
                <a class="btn btn-clay" href="#booking">Chọn ngày</a>
            </div>`;
        document.body.classList.add("has-book-bar");
        const bar = carDetail.querySelector(".book-bar");
        if ("IntersectionObserver" in window)
            new IntersectionObserver(([entry]) => bar.classList.toggle("is-hidden", entry.isIntersecting)).observe(document.getElementById("booking"));

        if (car.ownerUserId) {
            try {
                const host = await Market.api(`/hosts/${car.ownerUserId}/public`);
                const initial = escapeText(String(host.displayName || "?").trim().charAt(0).toUpperCase());
                document.getElementById("hostCard").innerHTML = `<span class="avatar" aria-hidden="true">${initial}</span><div><a href="./public-host.html?id=${Number(car.ownerUserId)}">${escapeText(host.displayName)}</a><p class="muted" style="margin:4px 0 0;font-size:14px">Xem các xe khác và đánh giá của chủ xe</p></div>`;
                document.getElementById("hostSection").hidden = false;
            } catch {
                /* Không lộ hồ sơ riêng khi chủ xe đang bị hạn chế. */
            }
        }
        setupDetailBooking(car);
        if (typeof SiteMotion !== "undefined") SiteMotion.refresh(carDetail);
    } catch (error) {
        carDetail.innerHTML = emptyState("Lỗi máy chủ", "Hiện chưa thể tải chi tiết xe. Vui lòng thử lại sau.");
        console.error(error);
    }
}

loadCarDetail();
