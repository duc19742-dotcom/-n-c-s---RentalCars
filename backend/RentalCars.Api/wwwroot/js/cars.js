// Danh sách xe: lọc, sắp xếp và bản đồ ngay trên trang; trạng thái nằm ở đường dẫn để gửi được cho người khác.
const carList = document.getElementById("carList");
const carCount = document.getElementById("carCount");
const searchForm = document.getElementById("marketSearchForm");
const results = document.getElementById("results");
const loadMore = document.getElementById("loadMore");
const mapToggle = document.getElementById("mapToggle");
const FILTERS = ["instantBook", "noDeposit", "delivery", "seats", "transmission", "fuelType"];
const FIELDS = ["city", "startDate", "endDate", "brand", "keyword", "minPrice", "maxPrice", "sort"];
let params = new URLSearchParams(location.search);
let cars = [];
let total = 0;
let page = 1;
let sequence = 0;
let map = null;

// Đưa trạng thái ở đường dẫn lên form và các nút lọc.
function paintForm() {
    const dates = CarUI.fillDates(searchForm, params);
    params.set("startDate", dates.startDate);
    params.set("endDate", dates.endDate);
    for (const name of FIELDS) if (!/Date$/.test(name) && searchForm.elements[name]) searchForm.elements[name].value = params.get(name) || "";
    paintChips();
}
function paintChips() {
    searchForm.querySelectorAll("[data-filter]").forEach((chip) => chip.setAttribute("aria-pressed", String(params.get(chip.dataset.filter) === chip.dataset.value)));
    const extra = ["brand", "keyword", "minPrice", "maxPrice"].filter((name) => params.get(name)).length;
    const badge = document.getElementById("moreCount");
    badge.hidden = !extra;
    badge.textContent = extra;
}
function setParam(name, value) {
    value ? params.set(name, value) : params.delete(name);
}
function apply() {
    paintChips();
    history.replaceState(null, "", `?${params}`);
    return Market.run(loadCars);
}

searchForm.addEventListener("click", (event) => {
    const chip = event.target.closest("[data-filter]");
    if (!chip) return;
    setParam(chip.dataset.filter, params.get(chip.dataset.filter) === chip.dataset.value ? "" : chip.dataset.value);
    apply();
});
searchForm.addEventListener("submit", (event) => {
    event.preventDefault();
    for (const name of FIELDS) setParam(name, searchForm.elements[name].value.trim());
    CarUI.saveDates(params.get("startDate"), params.get("endDate"));
    document.getElementById("moreFilters").open = false;
    apply();
});
searchForm.elements.sort.addEventListener("change", (event) => {
    setParam("sort", event.target.value);
    apply();
});
function clearFilters() {
    for (const name of [...FILTERS, "brand", "keyword", "minPrice", "maxPrice"]) params.delete(name);
    document.getElementById("moreFilters").open = false;
    paintForm();
    apply();
}
document.getElementById("clearFilters").addEventListener("click", clearFilters);
document.addEventListener("click", (event) => {
    const panel = document.getElementById("moreFilters");
    if (panel.open && !panel.contains(event.target) && !event.target.closest(".flatpickr-calendar")) panel.open = false;
});

function emptyResult() {
    const filtered = [...FILTERS, "brand", "keyword", "minPrice", "maxPrice"].some((name) => params.get(name));
    return `<div class="empty"><h2 class="h3">Không có xe phù hợp</h2><p>${filtered ? "Thử bỏ bớt bộ lọc hoặc đổi ngày." : "Xe ở đây đã kín lịch trong những ngày này. Thử đổi ngày hoặc thành phố khác."}</p>
        <div class="empty-actions">${filtered ? '<button type="button" class="btn btn-dark" data-clear>Bỏ hết bộ lọc</button>' : ""}${params.get("city") ? '<button type="button" class="btn btn-ghost" data-any-city>Xem mọi thành phố</button>' : ""}</div></div>`;
}
carList.addEventListener("click", (event) => {
    if (event.target.closest("[data-clear]")) clearFilters();
    if (event.target.closest("[data-any-city]")) {
        params.delete("city");
        paintForm();
        apply();
    }
});

function summary() {
    const city = params.get("city");
    return `<strong>${total} xe trống</strong>${city ? ` tại ${escapeText(city)}` : ""}<span> · ${CarUI.shortDate(params.get("startDate"))} đến ${CarUI.shortDate(params.get("endDate"))}</span>`;
}
async function loadCars({ more = false } = {}) {
    const version = ++sequence;
    page = more ? page + 1 : 1;
    if (!more) carList.innerHTML = CarUI.skeleton(6);
    const query = new URLSearchParams(params);
    query.set("page", page);
    query.set("pageSize", 12);
    try {
        const result = await Market.api(`/car-search?${query}`, { soft: true });
        if (version !== sequence) return;
        cars = more ? [...cars, ...result.items] : result.items;
        total = Number(result.total || 0);
        const html = result.items.map((car) => CarUI.card(car, { params, heading: "h2" })).join("");
        if (more) carList.insertAdjacentHTML("beforeend", html);
        else carList.innerHTML = html || emptyResult();
        carCount.innerHTML = summary();
        loadMore.hidden = cars.length >= total;
        Market.message("");
        if (map) map.show(cars);
    } catch (error) {
        if (version !== sequence) return;
        if (!more) carList.innerHTML = "";
        carCount.textContent = "Chưa tải được danh sách xe";
        loadMore.hidden = true;
        throw error;
    } finally {
        if (typeof SiteMotion !== "undefined") SiteMotion.refresh(carList);
    }
}
loadMore.addEventListener("click", () => Market.run(() => loadCars({ more: true })));

// ---------- Bản đồ ----------
const shortPrice = (value) => (value >= 1000000 ? `${(value / 1000000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}tr` : `${Math.round(value / 1000)}k`);
function loadLeaflet() {
    if (window.L) return Promise.resolve();
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "./vendor/leaflet/leaflet.css";
    document.head.append(css);
    const load = (src) => new Promise((resolve, reject) => {
        const script = Object.assign(document.createElement("script"), { src, onload: resolve, onerror: () => reject(new Error("Không tải được bản đồ")) });
        document.head.append(script);
    });
    return load("./vendor/leaflet/leaflet.js").then(() => load("./js/map-common.js?v=61"));
}
function createMap() {
    const leaflet = MapKit.create("carMap");
    const layer = L.featureGroup().addTo(leaflet);
    const markers = new Map();
    const highlight = (id, on) => markers.get(id)?.getElement()?.classList.toggle("is-on", on);
    carList.addEventListener("mouseover", (event) => highlight(Number(event.target.closest(".car")?.dataset.carId), true));
    carList.addEventListener("mouseout", (event) => highlight(Number(event.target.closest(".car")?.dataset.carId), false));
    return {
        leaflet,
        show(list) {
            layer.clearLayers();
            markers.clear();
            for (const car of list) {
                if (car.lat == null) continue;
                const name = `${escapeText(car.brand)} ${escapeText(car.model)}`;
                const query = new URLSearchParams({ carId: car.id, startDate: params.get("startDate"), endDate: params.get("endDate") });
                const marker = L.marker([car.lat, car.lng], { title: `${car.brand} ${car.model}`, icon: L.divIcon({ className: "price-pin", html: `<span>${shortPrice(car.pricePerDay)}</span>`, iconSize: null }) });
                marker.bindPopup(`<a class="map-card" href="./car-details.html?${escapeText(query.toString())}">${CarUI.image(car.imageUrl, name, "240px")}<strong>${name}</strong><span>${CarUI.reputation(car)}</span><b>${SiteFormat.money(car.quote?.totalPrice || car.pricePerDay)}</b><small>${car.quote ? ` cho ${car.quote.rentalDays} ngày` : " / ngày"}</small></a>`, { minWidth: 220, maxWidth: 240 });
                marker.addTo(layer);
                markers.set(car.id, marker);
            }
            leaflet.invalidateSize();
            if (markers.size) leaflet.fitBounds(layer.getBounds().pad(0.2), { maxZoom: 14 });
        },
    };
}
function paintToggle(on) {
    mapToggle.setAttribute("aria-pressed", String(on));
    mapToggle.innerHTML = on ? `${CarIcons.list}Danh sách` : `${CarIcons.map}Bản đồ`;
    results.classList.toggle("has-map", on);
    document.body.classList.toggle("map-open", on);
    document.getElementById("mapPane").hidden = !on;
}
mapToggle.addEventListener("click", async () => {
    const on = mapToggle.getAttribute("aria-pressed") !== "true";
    paintToggle(on);
    if (!on) return;
    await Market.run(async () => {
        await loadLeaflet();
        map ||= createMap();
        map.show(cars);
    });
});

paintToggle(false);
paintForm();
CarUI.fillCities(searchForm.elements.city, params.get("city") || "")
    .then((facets) => {
        const brand = searchForm.elements.brand;
        brand.insertAdjacentHTML("beforeend", facets.brands.map((item) => `<option value="${escapeText(item.brand)}">${escapeText(item.brand)} (${Number(item.count)})</option>`).join(""));
        brand.value = params.get("brand") || "";
    })
    .catch(() => {});
Favorites.load();
Market.run(loadCars);
