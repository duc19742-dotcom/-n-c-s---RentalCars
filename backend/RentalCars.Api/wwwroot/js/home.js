// Trang chủ: tải xe đang sẵn sàng và gửi tìm kiếm sang trang danh sách.
const featuredCars = document.getElementById("featuredCars");
const heroSearch = document.getElementById("heroSearch");

// Không gửi các ô bỏ trống để đường dẫn tìm kiếm gọn.
heroSearch?.addEventListener("submit", () => {
    for (const input of heroSearch.elements) if (input.name && !input.value) input.disabled = true;
    setTimeout(() => {
        for (const input of heroSearch.elements) input.disabled = false;
    });
});

function createFeaturedCard(car) {
    const name = `${escapeText(car.brand)} ${escapeText(car.model)}`;
    const image = safeImageUrl(car.imageUrl) || "/images/car-placeholder.svg";
    return `
        <a class="car" href="./car-details.html?carId=${Number(car.id)}" data-car-id="${Number(car.id)}" data-reveal>
            <div class="car-media">
                <img src="${image}" alt="${name}" loading="lazy" />
                ${car.licensePlate ? `<span class="plate">${escapeText(car.licensePlate)}</span>` : ""}
                <span class="car-go">${SiteIcons.arrow}</span>
            </div>
            <div class="car-body">
                <div><h3 class="h3">${name}</h3><div class="car-specs">${escapeText(SiteFormat.specLine(car))}</div></div>
                <div class="car-price"><strong>${SiteFormat.money(car.pricePerDay)}</strong><small>/ ngày</small></div>
            </div>
        </a>`;
}

const skeleton = '<div class="car car-skeleton" aria-hidden="true"><div class="car-media"></div><div class="bar"></div><div class="bar"></div></div>';

async function loadFeaturedCars() {
    featuredCars.innerHTML = skeleton.repeat(4);
    featuredCars.setAttribute("aria-busy", "true");
    try {
        const response = await fetch(`${API_BASE_URL}/car-search?pageSize=4`);
        const result = await response.json();
        if (!response.ok) throw new Error();
        const cars = (result.items || []).slice(0, 4);
        featuredCars.innerHTML = cars.length
            ? cars.map(createFeaturedCard).join("")
            : '<div class="empty"><h3>Chưa có xe sẵn sàng</h3><p>Các xe đã được duyệt sẽ hiện tại đây.</p></div>';
    } catch (error) {
        featuredCars.innerHTML = '<div class="empty"><h3>Không tải được danh sách xe</h3><p>Vui lòng thử lại sau ít phút.</p></div>';
        console.error(error);
    } finally {
        featuredCars.removeAttribute("aria-busy");
        if (typeof SiteMotion !== "undefined") SiteMotion.refresh(featuredCars);
    }
}

loadFeaturedCars();
