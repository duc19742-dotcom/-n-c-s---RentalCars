// Dùng chung cho các trang chủ xe (Hôm nay, Lịch, Xe của tôi): đọc ngày theo giờ Việt Nam, tải xe / đơn / ngày chặn, vẽ lịch tháng.
const HOST_ACTIVE = ["Pending", "AwaitingDeposit", "Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation", "Completed"];
const HOST_EARNING = ["Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation", "Completed"];
const CAR_TONES = ["moss", "clay", "slate", "ochre", "plum"];

function vnParts(value) {
    const date = new Date(toVietnamDate(value).getTime() + 7 * 3600000);
    return { y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate() };
}
function dayIndex(y, m, d) {
    return Date.UTC(y, m, d) / 86400000;
}
function vnDayIndex(value) {
    const p = vnParts(value);
    return dayIndex(p.y, p.m, p.d);
}
function bookingTone(status) {
    if (["Cancelled", "Expired"].includes(status)) return "danger";
    if (status === "InProgress") return "live";
    if (status === "Completed") return "done";
    if (status === "Confirmed") return "ok";
    return "wait";
}

// Xe, đơn (cả đơn đã hủy để vẽ đúng lịch sử) và ngày chặn của mọi xe; report là báo cáo thu nhập (có thể null).
async function loadHostData({ report = false } = {}) {
    const [cars, bookings, summary] = await Promise.all([
        Market.api("/hosts/cars"),
        Market.api("/rental-bookings?asHost=true").catch(() => []),
        report ? Market.api("/revenue-report").catch(() => null) : null,
    ]);
    const blockLists = await Promise.all(
        cars.map((car) =>
            Market.api(`/host-calendar/${car.id}`)
                .then((blocks) => (Array.isArray(blocks) ? blocks.map((block) => ({ ...block, carId: car.id })) : []))
                .catch(() => []),
        ),
    );
    return {
        cars,
        bookings: Array.isArray(bookings) ? bookings.filter((b) => HOST_ACTIVE.includes(b.status) || ["Cancelled", "Expired"].includes(b.status)) : [],
        blocks: blockLists.flat(),
        report: summary,
    };
}

// Lịch tháng: mỗi xe một màu, ngày chặn gạch chéo. state = { month: { y, m }, cars, bookings, blocks }.
function renderHostMonth(state, { calendar, title, legend }) {
    const { y, m } = state.month;
    const monthName = new Date(Date.UTC(y, m, 1)).toLocaleDateString("vi-VN", { month: "long", year: "numeric", timeZone: "UTC" });
    title.textContent = `Lịch ${monthName}`;
    const first = dayIndex(y, m, 1);
    const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // tuần bắt đầu từ thứ Hai
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const today = vnDayIndex(new Date());
    const toneOf = new Map(state.cars.map((car, index) => [car.id, CAR_TONES[index % CAR_TONES.length]]));
    const nameOf = new Map(state.cars.map((car) => [car.id, `${car.brand} ${car.model}`]));
    const events = [
        ...state.bookings
            .filter((b) => !["Cancelled", "Expired"].includes(b.status))
            .map((b) => ({ carId: b.carId, from: vnDayIndex(b.startDate), to: vnDayIndex(b.endDate), label: `#${b.id}`, href: `./trip.html?id=${b.id}`, title: `${nameOf.get(b.carId) || "Xe"} · #${b.id} · ${Market.status(b.status)}` })),
        ...state.blocks.map((block) => ({ carId: block.carId, from: vnDayIndex(block.startDate), to: vnDayIndex(block.endDate), label: "Chặn", block: true, href: `./host-calendar.html?carId=${block.carId}#blockPanel`, title: `${nameOf.get(block.carId) || "Xe"} · Chặn lịch${block.reason ? ` · ${block.reason}` : ""}` })),
    ];
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<div class="hc-day is-out"></div>');
    for (let d = 1; d <= days; d++) {
        const index = first + d - 1;
        const items = events.filter((event) => event.from <= index && event.to >= index);
        cells.push(`<div class="hc-day${index === today ? " is-today" : ""}${index < today ? " is-past" : ""}"><span class="hc-num">${d}</span>${items
            .slice(0, 3)
            .map((event) => `<a class="hc-event hc-${event.block ? "block" : toneOf.get(event.carId) || "moss"}${event.from === index ? " is-start" : ""}${event.to === index ? " is-end" : ""}" href="${event.href}" title="${escapeText(event.title)}">${event.from === index || d === 1 || (lead + d - 1) % 7 === 0 ? escapeText(event.label) : "&nbsp;"}</a>`)
            .join("")}${items.length > 3 ? `<span class="hc-more">+${items.length - 3}</span>` : ""}</div>`);
    }
    while (cells.length % 7) cells.push('<div class="hc-day is-out"></div>');
    calendar.innerHTML = `<div class="hc-grid" role="grid"><div class="hc-week">${["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((name) => `<span>${name}</span>`).join("")}</div><div class="hc-days">${cells.join("")}</div></div>`;
    legend.innerHTML =
        state.cars.map((car) => `<span><i class="hc-${toneOf.get(car.id)}"></i>${escapeText(car.brand)} ${escapeText(car.model)}</span>`).join("") +
        '<span><i class="hc-block"></i>Chặn lịch</span>';
}

// Nút ‹ Hôm nay › đổi tháng rồi vẽ lại.
function bindHostMonthNav(nav, state, redraw) {
    nav.addEventListener("click", (event) => {
        const button = event.target.closest("[data-month]");
        if (!button || !state.month) return;
        const step = Number(button.dataset.month);
        if (step === 0) {
            const now = vnParts(new Date());
            state.month = { y: now.y, m: now.m };
        } else {
            const date = new Date(Date.UTC(state.month.y, state.month.m + step, 1));
            state.month = { y: date.getUTCFullYear(), m: date.getUTCMonth() };
        }
        redraw();
    });
}
