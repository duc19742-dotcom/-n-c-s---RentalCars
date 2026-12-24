// "Xe của tôi": danh sách xe của chủ xe, mỗi xe có lối tắt sửa thông tin và mở lịch. Ưu đãi và vùng giao xe ở các tab bên cạnh.
const savedAs = new URLSearchParams(location.search).get("saved");
if (savedAs) {
    UI.toast(savedAs === "live" ? "Đã lưu. Thay đổi có hiệu lực ngay." : "Đã gửi xe cho sàn duyệt. Có kết quả bạn sẽ nhận thông báo.");
    history.replaceState(null, "", "./host-cars.html");
}
Market.run(async () => {
    const [cars, report] = await Promise.all([Market.api("/hosts/cars"), Market.api("/revenue-report").catch(() => null)]);
    const trips = new Map((report?.cars || []).map((car) => [car.carId, car.completedTrips]));
    const listingTone = { Approved: "live", Pending: "wait", Rejected: "danger", Suspended: "danger" };
    document.getElementById("hostCars").innerHTML = cars.length
        ? `<div class="host-cars">${cars
              .map((c) => {
                  const image = CarUI.thumb(c.imageUrl, 480);
                  return `<article class="host-car-card">
                <img src="${image}" alt="" loading="lazy" width="320" height="200" onerror="this.src='./images/car-placeholder.svg'">
                <div class="host-car-body">
                    <div class="tl-top"><span class="tl-id">${escapeText(c.licensePlate)}</span><span class="trip-chip trip-chip--${listingTone[c.listingStatus] || "wait"}">${escapeText(c.listingStatus === "Approved" ? "Đang hiển thị" : Market.approval(c.listingStatus))}</span></div>
                    <h3>${escapeText(c.brand)} ${escapeText(c.model)}</h3>
                    <p class="trip-muted">${Market.money(c.pricePerDay)}/ngày${Number(c.weekendPrice) ? ` · cuối tuần ${Market.money(c.weekendPrice)}` : ""}${Number(c.holidayPrice) ? ` · ngày lễ ${Market.money(c.holidayPrice)}` : ""} · ${trips.get(c.id) || 0} chuyến hoàn tất</p>
                    ${c.listingReviewNote && c.listingStatus !== "Approved" ? `<p class="host-car-note">${escapeText(c.listingReviewNote)}</p>` : ""}
                    <p class="market-actions"><a href="./host-car.html?id=${c.id}">Sửa thông tin &amp; giá</a><a href="./host-calendar.html?carId=${c.id}#blockPanel">Lịch</a></p>
                </div>
            </article>`;
              })
              .join("")}</div>`
        : '<div class="tl-empty"><h2>Chưa có xe nào</h2><p>Đăng xe đầu tiên để bắt đầu nhận khách.</p><a class="btn btn-dark" href="./host-car.html">Đăng xe</a></div>';
});
