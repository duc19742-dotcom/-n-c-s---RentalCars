// Trang chủ: ô tìm xe điền sẵn ngày, xe được thuê nhiều, thành phố, đánh giá và câu hỏi thường gặp.
const heroSearch = document.getElementById("heroSearch");
const featuredCars = document.getElementById("featuredCars");

CarUI.fillDates(heroSearch);
heroSearch.addEventListener("submit", () => {
    CarUI.saveDates(heroSearch.elements.startDate.value, heroSearch.elements.endDate.value);
    CarUI.cleanSubmit(heroSearch);
});

// Đặt nội dung vào một khối rồi hiện khối đó; không có dữ liệu thì khối vẫn ẩn.
function showBlock(sectionId, targetId, html) {
    if (!html) return;
    document.getElementById(targetId).innerHTML = html;
    const section = document.getElementById(sectionId);
    section.hidden = false;
    SiteMotion.refresh(section);
}

async function loadFeaturedCars() {
    featuredCars.innerHTML = CarUI.skeleton(4);
    featuredCars.setAttribute("aria-busy", "true");
    try {
        const { items } = await Market.api("/car-search?sort=trips&pageSize=8", { soft: true });
        featuredCars.innerHTML = items.map((car) => CarUI.card(car)).join("") || '<div class="empty"><h3>Chưa có xe sẵn sàng</h3><p>Các xe đã được duyệt sẽ hiện tại đây.</p></div>';
    } catch {
        featuredCars.innerHTML = '<div class="empty"><h3>Không tải được danh sách xe</h3><p>Vui lòng thử lại sau ít phút.</p></div>';
    } finally {
        featuredCars.removeAttribute("aria-busy");
        SiteMotion.refresh(featuredCars);
    }
}

const CITY_PHOTOS = { "Hà Nội": "ha-noi", "TP. Hồ Chí Minh": "ho-chi-minh", "Đà Nẵng": "da-nang", "Hải Phòng": "hai-phong", "Nha Trang": "nha-trang", "Đà Lạt": "da-lat" };
function cityTile({ city, count, minPrice }) {
    const photo = CITY_PHOTOS[city];
    return `<a class="city" href="./cars.html?city=${encodeURIComponent(city)}" data-reveal>
        ${photo ? `<img src="./media/cities/${photo}.webp" alt="" loading="lazy" />` : ""}
        <div><h3 class="h3">${escapeText(city)}</h3><p>${Number(count)} xe · từ ${SiteFormat.money(minPrice)}/ngày</p></div></a>`;
}

const reviewQuote = (review) => `<figure class="quote" data-reveal>
    <div class="stars" aria-label="${Number(review.rating)} trên 5 sao">${CarIcons.star.repeat(Number(review.rating))}</div>
    <blockquote>${escapeText(review.comment)}</blockquote>
    <figcaption><strong>${escapeText(review.author)}</strong><a href="./car-details.html?carId=${Number(review.carId)}">${escapeText(review.car)}</a> · ${escapeText(review.city)}</figcaption></figure>`;

// Câu trả lời lấy số từ chính sách đang áp dụng, nên đổi cấu hình là trang tự đúng theo.
function faqItems(p) {
    const free = [...(p.cancelTiers || [])].sort((a, b) => b.hoursBefore - a.hoursBefore);
    const period = (hours) => (hours >= 48 ? `${hours / 24} ngày` : `${hours} giờ`);
    const tiers = free.map((tier, index) => (index === 0 ? `trước giờ nhận từ ${period(tier.hoursBefore)}: ${tier.feePercent}%` : tier.hoursBefore ? `từ ${period(tier.hoursBefore)} đến ${period(free[index - 1].hoursBefore)}: ${tier.feePercent}%` : `dưới ${period(free[index - 1].hoursBefore)}: ${tier.feePercent}%`)).join("; ");
    return [
        ["Tôi cần giấy tờ gì để thuê xe?", "Giấy phép lái xe còn hạn và phù hợp với loại xe, cùng căn cước công dân. Bạn chụp giấy phép gửi lên một lần, những chuyến sau không phải gửi lại."],
        ["Phải trả bao nhiêu tiền trước?", `Trả trước ${p.depositPercent}% để giữ xe, phần còn lại trả sau hoặc trả chủ xe khi nhận. Bạn cũng có thể trả hết một lần. Tiền cọc (nếu có) ghi rõ trên từng xe và được trả lại khi bạn trả xe.`],
        ["Hủy chuyến có được hoàn tiền không?", `Có. Hủy trong ${p.freeCancelMinutes} phút sau khi thanh toán được hoàn đủ. Sau đó phí hủy tính trên tiền giữ chỗ: ${tiers}. Nếu chủ xe hủy, bạn được hoàn 100%.`],
        ["Có giao xe tận nơi không?", `Xe ghi “Giao tận nơi” sẽ được giao trong bán kính ${p.deliveryMaxKm} km. Phí tính theo km từ chỗ xe đến chỗ bạn, từ ${Market.money(p.deliveryMinFee)}, hiện ngay khi bạn chọn địa chỉ trên bản đồ.`],
        ["Trả xe trễ thì sao?", `Trễ dưới ${p.lateGraceMinutes} phút không tính phí. Trễ hơn thì tính theo giờ, từ ${p.lateFullDayAfterHours} giờ trở lên tính một ngày. Nếu biết trước sẽ trễ, bạn gửi yêu cầu gia hạn ngay trong trang chuyến đi.`],
        ["Xăng và phí cầu đường ai trả?", "Bạn nhận xe mức xăng nào thì trả lại mức đó. Phí cầu đường, gửi xe và phạt giao thông trong thời gian thuê do người thuê trả."],
    ];
}

async function loadExtras() {
    const [facets, reviews, settings] = await Promise.allSettled([
        CarUI.fillCities(heroSearch.elements.city),
        Market.api("/car-reviews/highlights", { soft: true }),
        Market.api("/public-settings", { soft: true }),
    ]);
    if (facets.value?.cities.length > 1) showBlock("thanh-pho", "cityTiles", facets.value.cities.slice(0, 6).map(cityTile).join(""));
    if (reviews.value?.length) showBlock("danh-gia", "homeReviews", reviews.value.slice(0, 3).map(reviewQuote).join(""));
    if (settings.value) {
        const p = settings.value.policy;
        document.getElementById("cancelPromise").textContent = `Hoàn đủ tiền trong ${p.freeCancelMinutes} phút sau khi thanh toán, sau đó hoàn theo bậc.`;
        showBlock("hoi-dap", "faqList", faqItems(p).map(([q, a]) => `<details><summary>${q}</summary><p>${escapeText(a)}</p></details>`).join(""));
    }
}

Favorites.load();
loadFeaturedCars();
loadExtras();
