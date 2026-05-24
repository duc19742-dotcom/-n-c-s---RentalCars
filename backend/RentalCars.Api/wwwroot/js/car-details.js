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

function buildGallery(car, carName) {
    const fallback = "https://placehold.co/1200x780/eef3f8/1f2937?text=Rental+Car";
    const images = car.images?.length
        ? car.images.sort((a, b) => a.sortOrder - b.sortOrder).map(item => item.imageUrl)
        : [car.imageUrl || fallback];
        window.changeMainCarImage = function (url, thumbnail) {
            document.getElementById("mainCarImage").src = url;

            document.querySelectorAll(".detail-gallery__thumb").forEach(item => {
                item.classList.remove("is-active");
            });

            thumbnail.classList.add("is-active");
        };

    return `
        <div class="detail-gallery">
            <img id="mainCarImage" src="${images[0]}" alt="${carName}" class="detail-gallery__main">

            <div class="detail-gallery__rail">
                ${images.map((url, index) => `
                    <img
                        src="${url}"
                        alt="${carName} - ảnh ${index + 1}"
                        class="detail-gallery__thumb ${index === 0 ? "is-active" : ""}"
                        onclick="changeMainCarImage('${url}', this)">
                `).join("")}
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
                    ${buildGallery(car, carName)}
                    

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
                        <section class="detail-booking rental-panel">
                            <p class="car-card__price-label">Giá thuê mỗi ngày</p>
                            <p class="detail-price">${Number(car.pricePerDay).toLocaleString("vi-VN")} VND</p>

                            <form id="detailBookingForm" class="detail-booking-form">
                                <div class="rental-date-grid">
                                    <div class="form-group">
                                        <label for="detailStartDate">Ngày nhận xe</label>
                                        <input id="detailStartDate" type="date" required>
                                    </div>

                                    <div class="form-group">
                                        <label for="detailEndDate">Ngày trả xe</label>
                                        <input id="detailEndDate" type="date" required>
                                    </div>
                                </div>

                                <div class="delivery-section">
                                    <p class="delivery-title">Địa điểm giao nhận xe</p>

                                    <label class="delivery-option">
                                        <input type="radio" name="pickupMethod" value="AtLocation" checked>
                                        <span>
                                            <strong>Tôi tự đến nhận xe</strong>
                                            <small>${car.rentalLocation || "Địa điểm đang cập nhật"}</small>
                                        </span>
                                        <em>Miễn phí</em>
                                    </label>

                                    <label class="delivery-option">
                                        <input type="radio" name="pickupMethod" value="Delivery">
                                        <span>
                                            <strong>Giao xe tận nơi</strong>
                                            <small>Nhân viên giao xe đến địa chỉ của bạn</small>
                                        </span>
                                        <em>+100.000 VND</em>
                                    </label>

                                    <div id="deliveryAddressGroup" class="form-group delivery-address" hidden>
                                        <label for="deliveryAddress">Địa chỉ giao xe</label>
                                        <textarea id="deliveryAddress" rows="3" placeholder="Nhập số nhà, đường, phường/xã, quận/huyện"></textarea>
                                    </div>
                                </div>

                                <div class="rental-price-summary">
                                    <div>
                                        <span>Đơn giá thuê</span>
                                        <strong>${Number(car.pricePerDay).toLocaleString("vi-VN")} VND/ngày</strong>
                                    </div>
                                    <div>
                                        <span>Số ngày thuê</span>
                                        <strong id="rentalDays">0 ngày</strong>
                                    </div>
                                    <div>
                                        <span>Phí giao xe</span>
                                        <strong id="deliveryFee">0 VND</strong>
                                    </div>
                                    <div class="rental-total">
                                        <span>Thành tiền</span>
                                        <strong id="rentalTotal">0 VND</strong>
                                    </div>
                                </div>

                                <button type="submit" class="detail-book-submit">
                                    Đặt xe và thanh toán
                                </button>

                                <p id="detailBookingMessage" class="form-message"></p>
                            </form>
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
                            <p><strong>Biển số xe:</strong> ${car.licensePlate || "Chưa cập nhật"}</p>
                        </section>
                    </aside>
                </section>
            </section>
        `;

        setupDetailBooking(car);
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

//Tính tiền và gửi booking

function formatMoney(value) {
    return Number(value || 0).toLocaleString("vi-VN");
}

function setupDetailBooking(car) {
    const form = document.getElementById("detailBookingForm");
    const startDateInput = document.getElementById("detailStartDate");
    const endDateInput = document.getElementById("detailEndDate");
    const deliveryAddressGroup = document.getElementById("deliveryAddressGroup");
    const deliveryAddressInput = document.getElementById("deliveryAddress");
    const rentalDays = document.getElementById("rentalDays");
    const deliveryFee = document.getElementById("deliveryFee");
    const rentalTotal = document.getElementById("rentalTotal");
    const message = document.getElementById("detailBookingMessage");

    if (!form || !startDateInput || !endDateInput || !deliveryAddressGroup || !deliveryAddressInput) {
        console.error("Không tìm thấy form đặt xe trong trang chi tiết.");
        return;
    }

    const today = new Date().toISOString().split("T")[0];
    startDateInput.min = today;
    endDateInput.min = today;

    function getPickupMethod() {
        return document.querySelector('input[name="pickupMethod"]:checked').value;
    }

    function calculatePrice() {
        const startDate = startDateInput.value;
        const endDate = endDateInput.value;
        const pickupMethod = getPickupMethod();

        if (!startDate || !endDate || endDate <= startDate) {
            rentalDays.textContent = "0 ngày";
            deliveryFee.textContent = "0 VND";
            rentalTotal.textContent = "0 VND";
            return;
        }

        const start = new Date(`${startDate}T00:00:00`);
        const end = new Date(`${endDate}T00:00:00`);
        const days = Math.round((end - start) / (1000 * 60 * 60 * 24));
        const shippingFee = pickupMethod === "Delivery" ? 100000 : 0;
        const total = days * Number(car.pricePerDay) + shippingFee;

        rentalDays.textContent = `${days} ngày`;
        deliveryFee.textContent = `${formatMoney(shippingFee)} VND`;
        rentalTotal.textContent = `${formatMoney(total)} VND`;
    }

    document.querySelectorAll('input[name="pickupMethod"]').forEach(input => {
        input.addEventListener("change", function () {
            const isDelivery = getPickupMethod() === "Delivery";
            deliveryAddressGroup.hidden = !isDelivery;
            deliveryAddressInput.required = isDelivery;

            if (!isDelivery) {
                deliveryAddressInput.value = "";
            }

            calculatePrice();
        });
    });

    startDateInput.addEventListener("change", function () {
        endDateInput.min = startDateInput.value || today;
        calculatePrice();
    });

    endDateInput.addEventListener("change", calculatePrice);

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const token = localStorage.getItem("token");

        if (!token) {
            message.textContent = "Bạn cần đăng nhập trước khi đặt xe.";
            message.className = "form-message form-message--error";
            return;
        }

        if (!startDateInput.value || !endDateInput.value || endDateInput.value <= startDateInput.value) {
            message.textContent = "Ngày trả xe phải sau ngày nhận xe.";
            message.className = "form-message form-message--error";
            return;
        }

        const pickupMethod = getPickupMethod();

        if (pickupMethod === "Delivery" && !deliveryAddressInput.value.trim()) {
            message.textContent = "Vui lòng nhập địa chỉ giao xe.";
            message.className = "form-message form-message--error";
            return;
        }

        try {
            const response = await fetch(`${API_BASE_URL}/bookings`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    carId: car.id,
                    startDate: startDateInput.value,
                    endDate: endDateInput.value,
                    pickupMethod: pickupMethod,
                    deliveryAddress: deliveryAddressInput.value.trim()
                })
            });

            const result = await response.json().catch(() => ({}));

            if (!response.ok) {
                message.textContent = result.message || "Đặt xe thất bại.";
                message.className = "form-message form-message--error";
                return;
            }

            message.textContent = "Đặt xe thành công. Đang chuyển đến thanh toán...";
            message.className = "form-message form-message--success";

            setTimeout(function () {
                window.location.href = `./payment.html?bookingId=${result.id}`;
            }, 800);
        } catch (error) {
            message.textContent = "Không thể kết nối đến máy chủ.";
            message.className = "form-message form-message--error";
        }
    });
}

loadCarDetail();