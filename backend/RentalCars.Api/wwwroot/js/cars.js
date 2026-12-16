// Tìm kiếm tại server để bộ lọc và phân trang khớp lịch xe thực tế, không tải toàn bộ xe về máy khách.
const carList = document.getElementById("carList");
const carCount = document.getElementById("carCount");
const searchForm = document.getElementById("marketSearchForm");
const searchParams = new URLSearchParams(location.search);
for (const input of searchForm.elements)
    if (input.name && searchParams.has(input.name)) input.value = searchParams.get(input.name);

// Nút lọc nhanh ghi vào ô ẩn rồi tìm lại; bấm lần nữa để bỏ lọc.
function syncChips() {
    searchForm.querySelectorAll("[data-filter]").forEach((chip) => {
        const value = searchForm.elements[chip.dataset.filter].value;
        chip.setAttribute("aria-pressed", String(value === chip.dataset.value));
    });
}
searchForm.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-filter]");
    if (!chip) return;
    const input = searchForm.elements[chip.dataset.filter];
    input.value = input.value === chip.dataset.value ? "" : chip.dataset.value;
    syncChips();
    searchForm.requestSubmit();
});
searchForm.addEventListener("submit", () => {
    for (const input of searchForm.elements) if (input.name && !input.value) input.disabled = true;
    setTimeout(() => {
        for (const input of searchForm.elements) input.disabled = false;
    });
});
syncChips();
if (searchParams.get("keyword") || searchParams.get("minPrice") || searchParams.get("maxPrice"))
    searchForm.querySelector(".more-filters").open = true;

function createCarCard(car) {
    const params = new URLSearchParams({ carId: car.id });
    for (const key of ["startDate", "endDate"]) if (searchParams.get(key)) params.set(key, searchParams.get(key));
    const name = `${escapeText(car.brand)} ${escapeText(car.model)}`;
    const specs = SiteFormat.specs(car);
    const district = SiteFormat.district(car.rentalLocation, car.city);
    if (district) specs.push([SiteIcons.pin, district]);
    const weekend = car.weekendPrice && Number(car.weekendPrice) !== Number(car.pricePerDay) ? ` · cuối tuần ${SiteFormat.money(car.weekendPrice)}` : "";
    return `
        <a class="car" href="./car-details.html?${escapeText(params.toString())}" data-car-id="${Number(car.id)}" data-reveal>
            <div class="car-media">
                <img src="${safeImageUrl(car.imageUrl) || "/images/car-placeholder.svg"}" alt="${name}" loading="lazy" />
                ${car.licensePlate ? `<span class="plate">${escapeText(car.licensePlate)}</span>` : ""}
                <span class="car-go">${SiteIcons.arrow}</span>
            </div>
            <div class="car-body">
                <div>
                    <h2 class="h3">${name}${car.year ? ` · ${Number(car.year)}` : ""}</h2>
                    <div class="car-meta">${specs.map(([icon, text]) => `<span>${icon}${escapeText(text)}</span>`).join("")}</div>
                </div>
                <div class="car-price"><strong>${SiteFormat.money(car.pricePerDay)}</strong><small>/ ngày${weekend}</small></div>
            </div>
            <div class="car-foot">
                <span>${car.instantBook ? '<b class="car-instant">⚡ Đặt nhanh</b> · ' : ""}${car.depositMethod === "None" ? "Không cần cọc" : car.depositMethod === "Motorbike" ? "Cọc xe máy" : `Cọc ${SiteFormat.money(car.securityDeposit)}`}</span>
                <span>${car.dailyKmLimit ? `Tối đa ${Number(car.dailyKmLimit)} km/ngày` : "Không giới hạn km"}</span>
            </div>
        </a>`;
}

const skeleton = '<div class="car car-skeleton" aria-hidden="true"><div class="car-media"></div><div class="bar"></div><div class="bar"></div></div>';

async function loadCars() {
    carList.innerHTML = skeleton.repeat(4);
    try {
        const result = await Market.api(`/car-search?${searchParams}`);
        const items = result.items || [];
        carList.innerHTML =
            items.map(createCarCard).join("") ||
            '<div class="empty"><h3>Không có xe phù hợp</h3><p>Thử đổi ngày, thành phố hoặc bỏ bớt bộ lọc.</p></div>';
        const total = Number(result.total || 0);
        const city = searchParams.get("city");
        carCount.textContent = `${total} xe phù hợp${city ? ` tại ${city}` : ""}`;
        const page = Number(result.page || 1);
        const size = Number(result.pageSize || items.length || 1);
        document.getElementById("searchPagination").innerHTML =
            total > size
                ? `${page > 1 ? `<button type="button" data-page="${page - 1}">Trang trước</button>` : ""}<span>Trang ${page} / ${Math.ceil(total / size)}</span>${page * size < total ? `<button type="button" data-page="${page + 1}">Trang sau</button>` : ""}`
                : "";
    } catch (error) {
        carList.innerHTML = "";
        carCount.textContent = "Không tải được danh sách xe";
        throw error;
    } finally {
        if (typeof SiteMotion !== "undefined") SiteMotion.refresh(carList);
    }
}
document.getElementById("searchPagination").addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (button) {
        searchParams.set("page", button.dataset.page);
        history.replaceState(null, "", `?${searchParams}`);
        Market.run(loadCars);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }
});
Market.run(loadCars);
