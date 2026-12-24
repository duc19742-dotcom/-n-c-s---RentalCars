// Trang "Lịch" của chủ xe: một lịch tháng có cả đơn thuê và ngày chặn của mọi xe, bên dưới là form chặn ngày theo từng xe.
const calendarCar = document.getElementById("calendarCar");
const calendarState = { month: null, cars: [], bookings: [], blocks: [] };
const monthParts = {
    calendar: document.getElementById("hostCalendar"),
    title: document.getElementById("hostMonthTitle"),
    legend: document.getElementById("hostLegend"),
};
const drawMonth = () => calendarState.month && renderHostMonth(calendarState, monthParts);

async function loadBlocks() {
    if (!calendarCar.value) return;
    const carId = Number(calendarCar.value);
    const blocks = await Market.api(`/host-calendar/${carId}`);
    calendarState.blocks = calendarState.blocks.filter((block) => block.carId !== carId).concat(blocks.map((block) => ({ ...block, carId })));
    document.getElementById("calendarList").innerHTML =
        blocks
            .map(
                (b) =>
                    `<article class="host-block">${Market.date(b.startDate)} → ${Market.date(b.endDate)} · ${escapeText(b.reason)} <button type="button" class="secondary" data-delete-block="${b.id}">Bỏ chặn</button></article>`,
            )
            .join("") || '<p class="trip-empty">Xe này chưa có ngày chặn.</p>';
    drawMonth();
}
Market.run(async () => {
    const data = await loadHostData();
    Object.assign(calendarState, data);
    const now = vnParts(new Date());
    calendarState.month = { y: now.y, m: now.m };
    drawMonth();
    if (!data.cars.length) {
        document.getElementById("blockPanel").innerHTML = '<div class="tl-empty"><h2>Chưa có xe nào</h2><p>Đăng xe trước, sau đó chặn lịch tại đây.</p><a class="btn btn-dark" href="./host-car.html">Đăng xe</a></div>';
        return;
    }
    calendarCar.innerHTML = data.cars
        .map((c) => `<option value="${c.id}">${escapeText(c.brand)} ${escapeText(c.model)} · ${escapeText(c.licensePlate)}</option>`)
        .join("");
    const selected = new URLSearchParams(location.search).get("carId");
    if (selected) calendarCar.value = selected;
    await loadBlocks();
});
bindHostMonthNav(document.querySelector(".host-month-nav"), calendarState, drawMonth);
calendarCar.addEventListener("change", () => Market.run(loadBlocks));
document.getElementById("calendarForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    Market.run(async () => {
        const data = Object.fromEntries(new FormData(form));
        await Market.post(`/host-calendar/${calendarCar.value}`, data);
        form.reset();
        await loadBlocks();
    });
});
document.getElementById("calendarList").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete-block]");
    if (button && (await UI.confirm("Khách sẽ đặt được xe trong khoảng thời gian này.", { title: "Bỏ chặn lịch", okText: "Bỏ chặn" })))
        Market.run(async () => {
            await Market.api(`/host-calendar/blocks/${button.dataset.deleteBlock}`, { method: "DELETE" });
            await loadBlocks();
        });
});
