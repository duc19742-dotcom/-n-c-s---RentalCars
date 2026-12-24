// Trang xe: ảnh, thông tin, lịch trống, điều kiện, đánh giá và thẻ tính tiền dẫn sang trang đặt xe.
const carDetail = document.getElementById("carDetail");
const pageParams = new URLSearchParams(location.search);
const carId = Number(pageParams.get("carId"));
const money = SiteFormat.money;

const splitLines = (text) => String(text || "").split("\n").map((line) => line.replace(/^[•\-\s]+/, "").trim()).filter(Boolean);
const bulletList = (items) => `<ul class="dlist">${items.map((item) => `<li>${escapeText(item)}</li>`).join("")}</ul>`;
const section = (title, body, id = "") => (body ? `<section class="dsec"${id ? ` id="${id}"` : ""}><h2>${title}</h2>${body}</section>` : "");
const emptyState = (title, text) => `<div class="empty"><h1 class="h3">${title}</h1><p>${text}</p><div class="empty-actions"><a class="btn btn-dark" href="./cars.html">Xem xe khác</a></div></div>`;

// Quay về đúng danh sách với bộ lọc cũ.
if (document.referrer.includes("/cars.html")) document.getElementById("backToList").href = document.referrer;

// Hiện ngay ảnh đã bấm ở trang danh sách để ảnh chuyển tiếp mượt sang trang này.
(() => {
    try {
        const saved = JSON.parse(sessionStorage.getItem("vt-car") || "null");
        if (!saved || Number(saved.id) !== carId) return;
        const src = safeImageUrl(saved.src);
        if (src) carDetail.innerHTML = `<div class="gallery single"><div class="gallery-main"><img src="${src}" alt="${escapeText(saved.alt)}"></div></div>`;
    } catch {
        /* Không có ảnh chuyển tiếp: trang tải bình thường. */
    }
})();

// ---------- Ảnh ----------
function gallery(images, name) {
    const side = images.slice(1, 5);
    const button = (url, index, sizes, extra) => `<button type="button" class="${index ? "" : "gallery-main"}" data-photo="${index}" aria-label="Xem ảnh ${index + 1}">${CarUI.image(url, index ? "" : name, sizes, extra)}</button>`;
    return `<div class="gallery${side.length ? "" : " single"}">
        ${button(images[0], 0, "(max-width: 860px) 100vw, 860px", 'fetchpriority="high"')}
        ${side.length ? `<div class="gallery-thumbs n${side.length}">${side.map((url, index) => button(url, index + 1, "(max-width: 860px) 25vw, 220px", "")).join("")}</div>` : ""}
        ${images.length > 1 ? `<span class="gallery-all">Xem ${images.length} ảnh</span>` : ""}
    </div>`;
}
function openLightbox(images, index, name) {
    const dialog = document.createElement("dialog");
    dialog.className = "lightbox";
    dialog.setAttribute("aria-label", `Ảnh ${name}`);
    const show = (next) => {
        index = (next + images.length) % images.length;
        dialog.innerHTML = `<p class="lb-count">${index + 1} / ${images.length}</p><button type="button" class="lb-close" aria-label="Đóng">×</button>
            <figure><img src="${escapeText(CarUI.thumb(images[index], 1600))}" alt="${escapeText(name)}, ảnh ${index + 1}"></figure>
            ${images.length > 1 ? `<button type="button" class="lb-prev" aria-label="Ảnh trước">${SiteIcons.arrow}</button><button type="button" class="lb-next" aria-label="Ảnh sau">${SiteIcons.arrow}</button>` : ""}`;
    };
    dialog.addEventListener("click", (event) => {
        if (event.target.closest(".lb-prev")) show(index - 1);
        else if (event.target.closest(".lb-next") || event.target.closest("img")) show(index + 1);
        else dialog.close();
    });
    dialog.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft") show(index - 1);
        if (event.key === "ArrowRight") show(index + 1);
    });
    let touch = 0;
    dialog.addEventListener("touchstart", (event) => (touch = event.touches[0].clientX), { passive: true });
    dialog.addEventListener("touchend", (event) => {
        const move = event.changedTouches[0].clientX - touch;
        if (Math.abs(move) > 50) show(index + (move < 0 ? 1 : -1));
    });
    dialog.addEventListener("close", () => {
        dialog.remove();
        SiteMotion.lock(false);
    });
    document.body.append(dialog);
    show(index);
    SiteMotion.lock(true);
    dialog.showModal();
}

// ---------- Nội dung ----------
const depositText = (car) => ({ None: "Không cần đặt cọc", Motorbike: "Để lại xe máy kèm giấy tờ, hoặc thỏa thuận với chủ xe" })[car.depositMethod] || `${money(car.securityDeposit)}, trả lại khi trả xe`;
function feeTable(car, policy) {
    const rows = [
        ["Trả xe trễ", `${money(car.lateFeePerHour)}/giờ`, `Trễ dưới ${policy.lateGraceMinutes} phút không tính. Từ ${policy.lateFullDayAfterHours} giờ tính một ngày.`],
        car.dailyKmLimit ? ["Đi quá số km", `${money(car.extraKmPrice)}/km`, `Mỗi ngày được đi ${Number(car.dailyKmLimit)} km, cộng dồn cả chuyến.`] : ["Số km", "Không giới hạn", ""],
        car.deliveryEnabled ? ["Giao xe tận nơi", car.deliveryFeePerKm ? `${money(car.deliveryFeePerKm)}/km` : "Miễn phí", `Trong ${Number(car.deliveryMaxKm)} km, tối thiểu ${money(policy.deliveryMinFee)}.`] : ["Giao xe tận nơi", "Không hỗ trợ", "Bạn đến chỗ xe để nhận."],
        ["Xăng, phí cầu đường, gửi xe", "Bạn tự trả", "Nhận xe mức xăng nào thì trả lại mức đó."],
        ["Vệ sinh, hư hỏng", "Theo biên bản", "Chỉ tính khi khác với ảnh và biên bản lúc nhận xe."],
    ];
    return `<table class="terms-table"><tbody>${rows.map(([name, value, note]) => `<tr><th scope="row">${name}</th><td>${value}${note ? `<small>${note}</small>` : ""}</td></tr>`).join("")}</tbody></table>`;
}
function reviewsSection(data) {
    const box = document.getElementById("reviewSection");
    box.hidden = false;
    if (!data.count) {
        box.innerHTML = "<h2>Đánh giá</h2><p>Xe chưa có đánh giá. Bạn có thể là người đầu tiên sau chuyến đi.</p>";
        return;
    }
    const card = (review) => {
        const initial = escapeText(String(review.author).trim().charAt(0).toUpperCase());
        return `<article class="review"><header><span class="avatar" aria-hidden="true">${initial}</span><div><strong>${escapeText(review.author)}</strong><small>${formatDateOnly(review.createdAt)}</small></div><div class="stars" aria-label="${Number(review.rating)} trên 5 sao">${CarIcons.star.repeat(Number(review.rating))}</div></header><p>${escapeText(review.comment)}</p></article>`;
    };
    box.innerHTML = `<h2 id="danh-gia">Đánh giá của khách</h2>
        <div class="review-top"><div class="review-score"><strong>${CarUI.rating(data.average)}</strong><p>${Number(data.count)} đánh giá sau chuyến đi</p></div>
        <div class="review-bars">${[5, 4, 3, 2, 1].map((star) => { const count = data.breakdown.find((row) => row.star === star)?.count || 0; return `<div><span>${star} sao</span><i style="--w:${Math.round((count / data.count) * 100)}%"></i><span>${count}</span></div>`; }).join("")}</div></div>
        <div id="reviewList">${data.items.slice(0, 4).map(card).join("")}</div>
        ${data.items.length > 4 ? '<button type="button" class="btn btn-ghost" id="moreReviews">Xem tất cả đánh giá</button>' : ""}`;
    document.getElementById("moreReviews")?.addEventListener("click", (event) => {
        document.getElementById("reviewList").innerHTML = data.items.map(card).join("");
        event.target.remove();
    });
}

// ---------- Thẻ tính tiền ----------
function setupBooking(car, calendar) {
    const form = document.getElementById("bookingForm");
    const start = form.elements.startDate;
    const end = form.elements.endDate;
    const lines = document.getElementById("bookingLines");
    const message = document.getElementById("bookingMessage");
    const submit = form.querySelector("button[type=submit]");
    start.min = end.min = Market.localNow();
    let sequence = 0;
    async function refresh() {
        const version = ++sequence;
        if (!start.value || !end.value) return;
        calendar?.select(start.value.slice(0, 10), end.value.slice(0, 10));
        CarUI.saveDates(start.value, end.value);
        try {
            const quote = await Market.api("/car-search/quote", { method: "POST", body: JSON.stringify({ carId: car.id, startDate: start.value, endDate: end.value, pickupMethod: "AtLocation" }), soft: true });
            if (version !== sequence) return;
            lines.innerHTML = CarUI.quoteLines(quote);
            message.textContent = "";
            submit.disabled = false;
            document.getElementById("barPrice").innerHTML = `<strong>${money(quote.totalPrice)}</strong> <span>${quote.rentalDays} ngày${quote.extraHours ? ` ${quote.extraHours} giờ` : ""}</span>`;
        } catch (error) {
            if (version !== sequence) return;
            lines.innerHTML = "";
            message.textContent = /không còn trống/i.test(error.message) ? "Xe đã kín trong khoảng này. Xem lịch trống bên cạnh để chọn ngày khác." : error.message;
            submit.disabled = true;
        }
    }
    start.addEventListener("change", refresh);
    end.addEventListener("change", refresh);
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        const query = new URLSearchParams({ carId: car.id, startDate: start.value, endDate: end.value });
        location.href = `./booking.html?${query}`;
    });
    refresh();
    return {
        pick(from, to) {
            start.value = `${from}${start.value.slice(10) || "T09:00"}`;
            end.value = `${to}${end.value.slice(10) || "T09:00"}`;
            refresh();
        },
    };
}
function tools(car, name) {
    const box = document.getElementById("detailTools");
    box.innerHTML = `<button type="button" id="shareCar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v7h14v-7"/></svg><span>Chia sẻ</span></button>${Favorites.button(car.id, name).replace("</button>", "<span>Lưu xe</span></button>")}`;
    box.hidden = false;
    document.getElementById("shareCar").addEventListener("click", async () => {
        const url = `${location.origin}/xe/${car.id}`;
        try {
            if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title: document.title, url });
            else {
                await navigator.clipboard.writeText(url);
                UI.toast("Đã chép liên kết xe");
            }
        } catch (error) {
            if (error.name !== "AbortError") UI.toast(`Liên kết xe: ${url}`, "info");
        }
    });
}
async function areaMap(car) {
    const box = document.getElementById("areaMap");
    if (!box || car.lat == null) return;
    const css = Object.assign(document.createElement("link"), { rel: "stylesheet", href: "./vendor/leaflet/leaflet.css" });
    document.head.append(css);
    const load = (src) => new Promise((resolve, reject) => document.head.append(Object.assign(document.createElement("script"), { src, onload: resolve, onerror: reject })));
    try {
        await load("./vendor/leaflet/leaflet.js");
        await load("./js/map-common.js?v=61");
        const map = MapKit.create("areaMap", { scrollWheelZoom: false }).setView([car.lat, car.lng], 14);
        L.circle([car.lat, car.lng], { radius: 700, color: "#c2582b", weight: 1.5, fillOpacity: 0.12 }).addTo(map);
    } catch {
        box.hidden = true;
    }
}

function render(car, policy) {
    const name = `${escapeText(car.brand)} ${escapeText(car.model)}`;
    const images = car.images?.length ? car.images.map((item) => item.imageUrl) : [car.imageUrl || "/images/car-placeholder.svg"];
    const available = car.status === "Available";
    document.title = `${car.brand} ${car.model} ${car.year || ""} — Rental Cars`;
    const weekend = car.weekendPrice && Number(car.weekendPrice) !== Number(car.pricePerDay) ? ` · cuối tuần ${money(car.weekendPrice)}` : "";
    const holiday = car.holidayPrice ? ` · ngày lễ ${money(car.holidayPrice)}` : "";
    const badges = [car.instantBook ? `${CarIcons.bolt}Đặt nhanh` : "", car.depositMethod === "None" ? "Không cần cọc" : "", car.deliveryEnabled ? "Giao tận nơi" : ""].filter(Boolean);
    const specs = [
        car.seats ? [SiteIcons.seat, "Số chỗ", `${Number(car.seats)} chỗ`] : null,
        car.transmission ? [SiteIcons.gear, "Hộp số", SiteFormat.transmission(car.transmission)] : null,
        car.fuelType ? [SiteIcons.fuel, "Nhiên liệu", SiteFormat.fuel(car.fuelType)] : null,
        [SiteIcons.pin, "Khu vực", car.area || car.city],
    ].filter(Boolean);
    carDetail.innerHTML = `
        ${gallery(images, name)}
        <div class="detail">
            <div>
                <h1 class="detail-title">${name}${car.year ? ` <span>${Number(car.year)}</span>` : ""}</h1>
                <div class="detail-sub">${CarUI.reputation(car)}${car.reviewCount ? '<a href="#reviewSection">Xem đánh giá</a>' : ""}${available ? "" : "<strong>Tạm ngừng cho thuê</strong>"}</div>
                ${badges.length ? `<div class="badges">${badges.map((badge) => `<span class="badge">${badge}</span>`).join("")}</div>` : ""}
                <div class="specs">${specs.map(([icon, label, value]) => `<div class="spec"><span>${icon} ${label}</span><b>${escapeText(value)}</b></div>`).join("")}</div>
                ${section("Giới thiệu", car.description ? `<p>${escapeText(car.description)}</p>` : "")}
                ${section("Trang bị trên xe", splitLines(`${car.characteristics || ""}\n${car.amenities || ""}`).length ? bulletList([...new Set(splitLines(`${car.characteristics || ""}\n${car.amenities || ""}`))]) : "")}
                <section class="dsec" id="carCalendar"><h2>Lịch trống</h2><p>Đang tải lịch…</p></section>
                ${section("Khi nhận xe cần mang", `${bulletList(["Giấy phép lái xe bản gốc, trùng với ảnh đã gửi", "Căn cước công dân (chủ xe đối chiếu rồi trả lại)"])}
                    <h3>Đặt cọc</h3><p>${depositText(car)}.</p>`)}
                ${section("Phí có thể phát sinh", feeTable(car, policy))}
                ${section("Chính sách hủy chuyến", CarUI.cancelTable(policy), "chinh-sach-huy")}
                ${section("Quy định của chủ xe", splitLines(car.policies).length ? bulletList(splitLines(car.policies)) : "")}
                ${section("Chỗ nhận xe", `<p>${escapeText(car.area || car.city)}. Địa chỉ chính xác hiện trong đơn sau khi chuyến được xác nhận.</p>${car.lat == null ? "" : '<div class="area-map" id="areaMap" aria-label="Khu vực nhận xe"></div>'}`)}
                <section class="dsec" id="hostSection" hidden><h2>Chủ xe</h2><div id="hostCard"></div></section>
            </div>
            <aside class="booking" id="booking">
                <p class="price"><strong>${money(car.pricePerDay)}</strong><span>/ ngày${weekend}${holiday}</span></p>
                ${available ? `<form id="bookingForm" class="search-dates">
                    <div class="dates">
                        <label>Nhận xe<input name="startDate" type="datetime-local" required></label>
                        <label>Trả xe<input name="endDate" type="datetime-local" required></label>
                    </div>
                    <dl class="lines" id="bookingLines"></dl>
                    <p id="bookingMessage" class="step-error" role="alert"></p>
                    <button type="submit" class="btn btn-clay" disabled>Tiếp tục đặt xe</button>
                    <p class="hint">${car.instantBook ? "Xe này được xác nhận ngay sau khi thanh toán." : "Bạn chưa phải trả tiền ở bước này. Chủ xe xác nhận rồi mới thanh toán."}</p>
                </form>` : '<p class="note">Chủ xe đang tạm ngừng cho thuê xe này.</p><a class="btn btn-dark" href="./cars.html">Xem xe khác</a>'}
            </aside>
        </div>
        ${available ? `<div class="book-bar"><div id="barPrice"><strong>${money(car.pricePerDay)}</strong> <span>/ ngày</span></div><a class="btn btn-clay" href="#booking">Đặt xe</a></div>` : ""}`;
    carDetail.querySelector(".gallery").addEventListener("click", (event) => {
        const photo = event.target.closest("[data-photo]");
        if (photo) openLightbox(images, Number(photo.dataset.photo), `${car.brand} ${car.model}`);
    });
    tools(car, name);
    if (available) {
        document.body.classList.add("has-book-bar");
        const bar = carDetail.querySelector(".book-bar");
        if ("IntersectionObserver" in window) new IntersectionObserver(([entry]) => bar.classList.toggle("is-hidden", entry.isIntersecting)).observe(document.getElementById("booking"));
    }
}

async function loadCarDetail() {
    if (!carId) {
        carDetail.innerHTML = emptyState("Không tìm thấy xe", "Đường dẫn đang thiếu mã xe. Hãy chọn xe từ danh sách.");
        return;
    }
    let car, settings;
    try {
        [car, settings] = await Promise.all([Market.api(`/cars/${carId}`, { soft: true }), Market.api("/public-settings", { soft: true })]);
    } catch (error) {
        carDetail.innerHTML = emptyState("Không mở được trang xe", escapeText(error.message) || "Xe này không tồn tại hoặc đã ngừng cho thuê.");
        return;
    }
    render(car, settings.policy);
    Favorites.load();
    const form = document.getElementById("bookingForm");
    if (form) CarUI.fillDates(form, pageParams);
    let booking = null;
    let calendar = null;
    try {
        const data = await Market.api(`/car-search/${carId}/calendar?days=180`, { soft: true });
        calendar = CarCalendar.mount(document.getElementById("carCalendar"), data, { onPick: (from, to) => booking?.pick(from, to) });
    } catch {
        document.getElementById("carCalendar").remove();
    }
    if (form) booking = setupBooking(car, calendar);
    areaMap(car);
    const [host, reviews, similar] = await Promise.allSettled([
        car.hostId ? Market.api(`/hosts/${car.hostId}/public`, { soft: true }) : Promise.reject(),
        Market.api(`/car-reviews/${carId}`, { soft: true }),
        Market.api(`/car-search/${carId}/similar`, { soft: true }),
    ]);
    if (host.value) {
        document.getElementById("hostCard").innerHTML = CarUI.hostCard(host.value);
        document.getElementById("hostSection").hidden = false;
    }
    if (reviews.value) reviewsSection(reviews.value);
    if (similar.value?.length) {
        const box = document.getElementById("similarSection");
        box.innerHTML = `<h2>Xe tương tự ở ${escapeText(car.city)}</h2><div class="cars-strip">${similar.value.map((item) => CarUI.card(item, { params: form ? new URLSearchParams(new FormData(form)) : null })).join("")}</div>`;
        box.hidden = false;
        SiteMotion.refresh(box);
    }
}
loadCarDetail();
