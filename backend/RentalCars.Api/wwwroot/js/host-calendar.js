const calendarCar = document.getElementById("calendarCar");
async function loadCalendar() {
    if (!calendarCar.value) return;
    const blocks = await Market.api(`/host-calendar/${calendarCar.value}`);
    document.getElementById("calendarList").innerHTML =
        blocks
            .map(
                (b) =>
                    `<article class="market-panel">${Market.date(b.startDate)} → ${Market.date(b.endDate)} · ${escapeText(b.reason)} <button data-delete-block="${b.id}">Bỏ chặn</button></article>`,
            )
            .join("") || "Chưa có lịch chặn. Xem đơn thuê tại mục Đơn chủ xe.";
}
Market.run(async () => {
    const cars = await Market.api("/hosts/cars");
    calendarCar.innerHTML = cars
        .map(
            (c) =>
                `<option value="${c.id}">${escapeText(c.brand)} ${escapeText(c.model)} · ${escapeText(c.licensePlate)}</option>`,
        )
        .join("");
    const selected = new URLSearchParams(location.search).get("carId");
    if (selected) calendarCar.value = selected;
    await loadCalendar();
});
calendarCar.addEventListener("change", () => Market.run(loadCalendar));
document.getElementById("calendarForm").addEventListener("submit", (event) => {
    event.preventDefault();
    Market.run(async () => {
        const data = Object.fromEntries(new FormData(event.currentTarget));
        await Market.post(`/host-calendar/${calendarCar.value}`, data);
        await loadCalendar();
    });
});
document.getElementById("calendarList").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-delete-block]");
    if (button && (await UI.confirm("Khách sẽ đặt được xe trong khoảng thời gian này.", { title: "Bỏ chặn lịch", okText: "Bỏ chặn" })))
        Market.run(async () => {
            await Market.api(`/host-calendar/blocks/${button.dataset.deleteBlock}`, { method: "DELETE" });
            await loadCalendar();
        });
});
