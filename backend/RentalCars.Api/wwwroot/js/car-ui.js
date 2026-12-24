// Phần dùng chung cho mọi trang hiển thị xe cho khách: ảnh đúng cỡ, thẻ xe, yêu thích, ngày giờ mặc định.
const CarIcons = {
    star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.3S3.5 15.4 3.5 9.3A4.7 4.7 0 0 1 12 6.6a4.7 4.7 0 0 1 8.5 2.7c0 6.1-8.5 11-8.5 11z"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.2 2 4.5 13.6h6L9.8 22l9-12.2h-6.3z"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m9 4-6 2.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
};

const CarUI = {
    // Ảnh xe được máy chủ thu nhỏ theo cỡ hiển thị; ảnh ở nơi khác giữ nguyên.
    thumb(url, width = 480) {
        const path = String(url || "").trim();
        const match = path.match(/^\/((?:uploads|media\/cars)\/[^/?#]+\.(?:jpe?g|png|webp))$/i);
        return match ? `/thumb/${width}/${match[1]}` : safeImageUrl(path) || "/images/car-placeholder.svg";
    },
    image(url, alt, sizes = "(max-width: 700px) 92vw, 420px", extra = 'loading="lazy"') {
        const small = CarUI.thumb(url, 480);
        const set = small.startsWith("/thumb/") ? ` srcset="${escapeText(small)} 480w, ${escapeText(CarUI.thumb(url, 960))} 960w, ${escapeText(CarUI.thumb(url, 1600))} 1600w" sizes="${sizes}"` : "";
        return `<img src="${escapeText(small)}"${set} alt="${alt}" decoding="async" ${extra} />`;
    },
    rating: (value) => Number(value).toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    // "4,8 (12) · 15 chuyến"; xe mới chưa có chuyến nào thì ghi rõ thay vì hiện 0 sao.
    reputation(car) {
        const trips = Number(car.tripCount || 0);
        const parts = [];
        if (car.rating) parts.push(`<span class="car-star">${CarIcons.star}<b>${CarUI.rating(car.rating)}</b></span><span class="car-count">(${Number(car.reviewCount)})</span>`);
        parts.push(trips ? `<span>${trips} chuyến</span>` : "<span>Xe mới đăng</span>");
        return `<div class="car-rep">${parts.join("")}</div>`;
    },
    // params: ngày đang chọn, chuyển tiếp sang trang xe để khách không phải nhập lại.
    card(car, { params, heading = "h3" } = {}) {
        const query = new URLSearchParams({ carId: car.id });
        for (const key of ["startDate", "endDate"]) if (params?.get(key)) query.set(key, params.get(key));
        const name = `${escapeText(car.brand)} ${escapeText(car.model)}`;
        const day = SiteFormat.money(car.pricePerDay);
        const length = car.quote ? `${car.quote.rentalDays} ngày${car.quote.extraHours ? ` ${car.quote.extraHours} giờ` : ""}` : "";
        const price = car.quote
            ? `<strong>${SiteFormat.money(car.quote.totalPrice)}</strong><small>${length} · ${day}/ngày</small>`
            : `<strong>${day}</strong><small>/ ngày</small>`;
        const perks = [
            car.depositMethod === "None" ? "Không cần cọc" : "",
            car.deliveryEnabled ? "Giao tận nơi" : "",
        ].filter(Boolean);
        return `
        <article class="car" data-car-id="${Number(car.id)}" data-reveal>
            <a class="car-link" href="./car-details.html?${escapeText(query.toString())}">
                <div class="car-media">
                    ${CarUI.image(car.imageUrl, name)}
                    ${car.instantBook ? `<span class="car-tag">${CarIcons.bolt}Đặt nhanh</span>` : ""}
                </div>
                <div class="car-info">
                    ${CarUI.reputation(car)}
                    <${heading} class="car-name">${name}${car.year ? ` <span>${Number(car.year)}</span>` : ""}</${heading}>
                    <p class="car-line">${escapeText(SiteFormat.specLine(car))}</p>
                    <p class="car-line car-area">${SiteIcons.pin}${escapeText(car.area || car.city || "")}</p>
                    <div class="car-bottom"><div class="car-total">${price}</div>${perks.length ? `<ul class="car-perks">${perks.map((perk) => `<li>${perk}</li>`).join("")}</ul>` : ""}</div>
                </div>
            </a>
            ${Favorites.button(car.id, name)}
        </article>`;
    },
    skeleton: (count) => '<div class="car car-skeleton" aria-hidden="true"><div class="car-media"></div><div class="bar"></div><div class="bar"></div></div>'.repeat(count),

    // Ngày giờ gợi ý: 9 giờ sáng ngày mai đến 9 giờ sau đó hai ngày (sau 20 giờ thì lùi thêm một ngày cho kịp chuẩn bị).
    defaultDates(now = new Date()) {
        const vietnam = new Date(now.getTime() + 7 * 3600000);
        const lead = vietnam.getUTCHours() >= 20 ? 2 : 1;
        const day = (offset) => new Date(Date.UTC(vietnam.getUTCFullYear(), vietnam.getUTCMonth(), vietnam.getUTCDate() + offset)).toISOString().slice(0, 10);
        return { startDate: `${day(lead)}T09:00`, endDate: `${day(lead + 2)}T09:00` };
    },
    // Ngày khách chọn gần nhất được nhớ trong phiên; ngày đã qua thì bỏ.
    savedDates(now = new Date()) {
        try {
            const saved = JSON.parse(sessionStorage.getItem("rc.dates") || "null");
            const limit = new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 16);
            if (saved?.startDate > limit && saved.endDate > saved.startDate) return saved;
        } catch {
            /* Không đọc được thì dùng ngày gợi ý. */
        }
        return null;
    },
    saveDates(startDate, endDate) {
        if (!startDate || !endDate) return;
        try {
            sessionStorage.setItem("rc.dates", JSON.stringify({ startDate, endDate }));
        } catch {
            /* Bộ nhớ phiên bị chặn: bỏ qua. */
        }
    },
    fillDates(form, params) {
        const asked = { startDate: params?.get("startDate") || "", endDate: params?.get("endDate") || "" };
        const upcoming = asked.startDate > new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16) && asked.endDate > asked.startDate;
        const dates = upcoming ? asked : CarUI.savedDates() || CarUI.defaultDates();
        form.elements.startDate.value = dates.startDate;
        form.elements.endDate.value = dates.endDate;
        return dates;
    },
    // Danh sách thành phố lấy từ xe đang mở thuê thật, không ghi cứng.
    async fillCities(select, selected = "") {
        const facets = await Market.api("/car-search/facets", { soft: true });
        const cities = facets.cities.map((item) => item.city);
        if (selected && !cities.includes(selected)) cities.push(selected);
        select.innerHTML = `<option value="">Mọi thành phố</option>${cities.map((city) => `<option${city === selected ? " selected" : ""}>${escapeText(city)}</option>`).join("")}`;
        return facets;
    },
    // Từng dòng tiền của báo giá: gộp ngày cùng loại, cùng giá.
    quoteLines(quote) {
        const money = SiteFormat.money;
        const groups = new Map();
        quote.dailyPrices.forEach((price, index) => {
            const kind = quote.dayKinds?.[index] || "Weekday";
            const row = groups.get(`${kind}|${price}`) || { kind, price, days: 0 };
            row.days++;
            groups.set(`${kind}|${price}`, row);
        });
        const label = { Weekday: "Ngày thường", Weekend: "Cuối tuần" };
        const rows = [...groups.values()].map((row) => [`${escapeText(label[row.kind] || row.kind)}<small>${money(row.price)} × ${row.days} ngày</small>`, money(row.price * row.days)]);
        if (quote.extraHours) rows.push([`Thêm ${Number(quote.extraHours)} giờ<small>${money(quote.lateFeePerHour)}/giờ</small>`, money(quote.extraHoursFee)]);
        if (quote.deliveryFee) rows.push([`Giao xe tận nơi${quote.deliveryKm ? `<small>khoảng ${Number(quote.deliveryKm).toLocaleString("vi-VN")} km</small>` : ""}`, money(quote.deliveryFee)]);
        const discount = quote.discountAmount ? `<div class="minus"><dt>Ưu đãi ${escapeText(quote.promotionCode || "")}</dt><dd>−${money(quote.discountAmount)}</dd></div>` : "";
        return `${rows.map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("")}${discount}<div class="total"><dt>Tổng tiền thuê</dt><dd>${money(quote.totalPrice)}</dd></div>`;
    },
    // Mức hoàn tiền theo từng bậc, lấy từ chính sách đang áp dụng.
    cancelTable(policy) {
        const tiers = [...policy.cancelTiers].sort((x, y) => y.hoursBefore - x.hoursBefore);
        const period = (hours) => (hours >= 48 ? `${hours / 24} ngày` : `${hours} giờ`);
        const rows = [[`Trong ${policy.freeCancelMinutes} phút sau khi thanh toán`, "Hoàn đủ 100%"]];
        tiers.forEach((tier, index) => {
            const when = index === 0 ? `Trước giờ nhận từ ${period(tier.hoursBefore)}` : tier.hoursBefore ? `Trước giờ nhận ${period(tier.hoursBefore)} đến ${period(tiers[index - 1].hoursBefore)}` : `Dưới ${period(tiers[index - 1].hoursBefore)}`;
            rows.push([when, tier.feePercent >= 100 ? "Không hoàn tiền giữ chỗ" : `Hoàn ${100 - tier.feePercent}% tiền giữ chỗ`]);
        });
        rows.push(["Chủ xe hủy", "Hoàn đủ 100%"]);
        return `<table class="terms-table"><tbody>${rows.map(([when, back]) => `<tr><th scope="row">${when}</th><td>${back}</td></tr>`).join("")}</tbody></table>
            <p class="muted" style="margin-top:12px;font-size:14px">Tiền giữ chỗ là ${policy.depositPercent}% tổng tiền thuê. Phần bạn trả nhiều hơn luôn được hoàn đủ.</p>`;
    },
    // Thẻ giới thiệu chủ xe: số chuyến, đánh giá, tốc độ trả lời.
    hostCard(host) {
        const initial = escapeText(String(host.displayName || "?").trim().charAt(0).toUpperCase());
        const minutes = Number(host.responseMinutes);
        const stats = [
            [host.trips || "Mới", host.trips ? "chuyến đã cho thuê" : "chủ xe"],
            host.rating ? [CarUI.rating(host.rating), `${host.reviewCount} đánh giá`] : null,
            host.responseRate != null ? [`${Math.round(host.responseRate)}%`, "tỷ lệ phản hồi"] : null,
            host.responseMinutes != null ? [minutes < 60 ? `${Math.max(1, Math.round(minutes))} phút` : `${Math.round(minutes / 60)} giờ`, "thời gian phản hồi"] : null,
        ].filter(Boolean);
        return `<div class="host-card"><span class="avatar" aria-hidden="true">${initial}</span><div><a href="./public-host.html?id=${Number(host.userId)}">${escapeText(host.displayName)}</a>
            <p class="muted" style="margin-top:4px">Hồ sơ đã duyệt · tham gia từ ${new Date(host.createdAt).getFullYear()} · ${Number(host.cars)} xe</p></div></div>
            <dl class="host-stats">${stats.map(([value, label]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("")}</dl>`;
    },
    shortDate(value) {
        const date = toVietnamDate(value);
        if (!date) return "";
        const options = { timeZone: "Asia/Ho_Chi_Minh" };
        return `${date.toLocaleTimeString("vi-VN", { ...options, hour: "2-digit", minute: "2-digit", hour12: false })} ${date.toLocaleDateString("vi-VN", { ...options, weekday: "short", day: "2-digit", month: "2-digit" })}`;
    },
    // Chỉ gửi ô có giá trị để đường dẫn gọn, dễ gửi cho người khác.
    cleanSubmit(form) {
        for (const input of form.elements) if (input.name && !input.value) input.disabled = true;
        setTimeout(() => {
            for (const input of form.elements) input.disabled = false;
        });
    },
};

// Xe yêu thích: khách chưa đăng nhập lưu trong trình duyệt, đăng nhập xong thì gộp vào tài khoản.
const Favorites = (() => {
    const KEY = "rc.favorites";
    let ids = new Set();
    const signedIn = () => !!localStorage.getItem("token");
    const readLocal = () => {
        try {
            return JSON.parse(localStorage.getItem(KEY) || "[]").map(Number).filter(Boolean);
        } catch {
            return [];
        }
    };
    function paint() {
        document.querySelectorAll("[data-favorite]").forEach((button) => {
            const on = ids.has(Number(button.dataset.favorite));
            button.setAttribute("aria-pressed", String(on));
            button.setAttribute("aria-label", `${on ? "Bỏ lưu" : "Lưu"} ${button.dataset.name || "xe"}`);
        });
    }
    async function load() {
        const local = readLocal();
        ids = new Set(local);
        paint();
        if (!signedIn()) return ids;
        try {
            for (const id of local) await Market.api(`/favorites/${id}`, { method: "PUT", soft: true });
            if (local.length) localStorage.removeItem(KEY);
            ids = new Set(await Market.api("/favorites/ids", { soft: true }));
            paint();
        } catch {
            /* Không tải được danh sách yêu thích thì thẻ xe vẫn dùng bình thường. */
        }
        return ids;
    }
    async function toggle(id) {
        const on = !ids.has(id);
        on ? ids.add(id) : ids.delete(id);
        paint();
        if (!signedIn()) {
            localStorage.setItem(KEY, JSON.stringify([...ids]));
            UI.toast(on ? "Đã lưu xe. Đăng nhập để xem lại trên máy khác." : "Đã bỏ lưu xe");
        } else {
            try {
                await Market.api(`/favorites/${id}`, { method: on ? "PUT" : "DELETE" });
                UI.toast(on ? "Đã lưu vào xe yêu thích" : "Đã bỏ khỏi xe yêu thích");
            } catch (error) {
                on ? ids.delete(id) : ids.add(id);
                paint();
                UI.toast(error.message, "error");
            }
        }
        document.dispatchEvent(new CustomEvent("site:favorite", { detail: { id, saved: ids.has(id) } }));
    }
    const button = (id, name = "") =>
        `<button type="button" class="fav" data-favorite="${Number(id)}" data-name="${name}" aria-pressed="${ids.has(Number(id))}" aria-label="${ids.has(Number(id)) ? "Bỏ lưu" : "Lưu"} ${name}">${CarIcons.heart}</button>`;
    document.addEventListener("click", (event) => {
        const target = event.target.closest?.("[data-favorite]");
        if (!target) return;
        event.preventDefault();
        toggle(Number(target.dataset.favorite));
    });
    return { load, toggle, button, has: (id) => ids.has(Number(id)), list: () => [...ids] };
})();
