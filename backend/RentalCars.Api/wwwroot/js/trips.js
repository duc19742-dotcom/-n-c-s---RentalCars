// Một danh sách dùng hai chế độ; backend luôn kiểm tra chủ sở hữu, không tin tham số trên URL.
const TRIP_GROUPS = [
    ["upcoming", "Sắp tới", ["Pending", "AwaitingDeposit", "Confirmed"]],
    ["active", "Đang thuê", ["AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation"]],
    ["done", "Đã xong", ["Completed", "Cancelled", "Expired"]],
];
function tripTone(status) {
    if (["Cancelled", "Expired"].includes(status)) return "danger";
    if (status === "InProgress") return "live";
    if (status === "Completed") return "done";
    if (status === "Confirmed") return "ok";
    return "wait";
}
function tripCard(b, asHost) {
    const image = CarUI.thumb(b.car.imageUrl, 480);
    const unread = Number(b.unreadMessages) || 0;
    const due = Number(b.rentalDue) || 0;
    const cancelOpen = (b.cancellations || []).some((c) => c.status === "Pending");
    const hint = cancelOpen ? (Market.staff() ? "Có yêu cầu hủy cần duyệt" : "Yêu cầu hủy đang chờ sàn duyệt") : {
        Pending: asHost ? "Cần bạn chấp nhận hoặc từ chối" : "Đang chờ chủ xe phản hồi",
        AwaitingDeposit: asHost ? "Chờ khách trả trước" : "Cần trả trước để giữ xe",
        AwaitingHandoverConfirmation: asHost ? "Chờ khách xác nhận biên bản nhận xe" : "Cần bạn xác nhận biên bản nhận xe",
        AwaitingReturnConfirmation: asHost ? "Chờ khách xác nhận biên bản trả xe" : "Cần bạn xác nhận biên bản trả xe",
    }[b.status];
    // Quá giờ hẹn thì nhãn trạng thái ("Đã xác nhận", "Đang thuê") dễ gây hiểu lầm: thay bằng nhãn quá giờ và việc cần làm.
    const late = Market.late(b);
    const pickup = late?.kind === "pickup";
    const chip = late ? (pickup && asHost ? "Quá giờ giao xe" : pickup ? "Quá giờ nhận xe" : "Quá giờ trả xe") : Market.status(b.status);
    const lateHint = !late
        ? ""
        : asHost
          ? pickup ? `Trễ ${late.span}: lập biên bản giao xe, hoặc báo khách chưa đến` : `Khách trả trễ ${late.span}: gọi khách, nhận xe rồi lập biên bản trả xe`
          : Market.staff()
            ? pickup ? `Trễ ${late.span}, chủ xe chưa lập biên bản giao xe` : `Trễ ${late.span}, chưa có biên bản trả xe`
            : pickup ? `Trễ ${late.span}, chủ xe chưa giao xe: nhờ sàn hỗ trợ hoặc hủy chuyến` : `Trễ ${late.span}: trả xe ngay hoặc nhờ sàn hỗ trợ`;
    return `<a class="tl-card${late ? " is-late" : ""}" href="./trip.html?id=${b.id}">
        <img src="${image}" alt="" loading="lazy" width="240" height="160" onerror="this.src='./images/car-placeholder.svg'">
        <div class="tl-body">
            <div class="tl-top"><span class="tl-id">#${b.id}</span><span class="trip-chip trip-chip--${late ? "danger" : tripTone(b.status)}">${escapeText(chip)}</span>${unread ? `<span class="tl-unread">${unread} tin mới</span>` : ""}</div>
            <h2>${escapeText(b.car.brand)} ${escapeText(b.car.model)}</h2>
            <p class="tl-dates">${Market.date(b.startDate)} <span aria-hidden="true">→</span> ${Market.date(b.endDate)}</p>
            <p class="tl-place">${escapeText(b.deliveryAddress || b.car.city || b.car.rentalLocation || "")}${asHost || Market.staff() ? ` · ${escapeText(b.customer?.fullName || "")}` : ""}</p>
            ${lateHint ? `<p class="tl-hint tl-hint--late">${lateHint}</p>` : hint ? `<p class="tl-hint">${hint}</p>` : ""}
            <div class="tl-foot"><span><strong>${Market.money(b.totalPrice)}</strong>${due > 0 && !["Cancelled", "Expired"].includes(b.status) ? ` · còn thiếu ${Market.money(due)}` : ""}</span><span class="tl-go">Chi tiết →</span></div>
        </div>
    </a>`;
}
// Thanh "Chuyến của tôi / Đơn cho xe của tôi" chỉ có nghĩa với khách đồng thời là chủ xe.
(() => {
    const modes = document.getElementById("tripModes");
    const title = document.getElementById("tripsTitle");
    const user = Market.user();
    const asHostMode = new URLSearchParams(location.search).get("mode") === "host";
    if (!modes || !user) return;
    if (Market.staff()) {
        modes.hidden = true;
        if (title) title.textContent = "Đơn trên sàn";
        return;
    }
    if (title) title.textContent = asHostMode ? "Đơn thuê xe của bạn" : "Chuyến của tôi";
    if (asHostMode) return;
    modes.hidden = true;
    if (typeof siteHostStatus === "function") siteHostStatus(user).then((host) => (modes.hidden = !host));
})();
Market.run(async () => {
    const params = new URLSearchParams(location.search);
    const asHost = params.get("mode") === "host";
    const bookings = await Market.api(`/rental-bookings?asHost=${asHost}`);
    const list = document.getElementById("tripList");
    const tabs = document.getElementById("tripTabs");
    if (!bookings.length) {
        tabs.innerHTML = "";
        list.innerHTML = `<div class="tl-empty"><h2>${asHost ? "Chưa có đơn nào cho xe của bạn" : "Bạn chưa có chuyến đi nào"}</h2><p>${asHost ? "Đơn mới sẽ hiện ở đây khi khách đặt xe của bạn." : "Chọn một chiếc xe phù hợp và đặt chuyến đầu tiên."}</p>${asHost ? "" : '<a class="btn btn-dark" href="./cars.html">Tìm xe ngay</a>'}</div>`;
        return;
    }
    const groups = TRIP_GROUPS.map(([key, label, statuses]) => [key, label, bookings.filter((b) => statuses.includes(b.status))]);
    // Mặc định mở nhóm đầu tiên có chuyến: đang thuê trước, rồi sắp tới.
    const preferred = params.get("tab") || ["active", "upcoming", "done"].find((key) => groups.find(([k]) => k === key)[2].length);
    const show = (key) => {
        const [, , items] = groups.find(([k]) => k === key);
        tabs.querySelectorAll("button").forEach((button) => button.setAttribute("aria-selected", String(button.dataset.tab === key)));
        const ordered = [...items].sort((a, b) =>
            key === "done" ? new Date(b.startDate) - new Date(a.startDate) : new Date(a.startDate) - new Date(b.startDate),
        );
        list.innerHTML = ordered.length
            ? `<div class="tl-grid">${ordered.map((b) => tripCard(b, asHost)).join("")}</div>`
            : `<p class="tl-none">Không có chuyến nào trong mục này.</p>`;
        const url = new URL(location.href);
        url.searchParams.set("tab", key);
        history.replaceState(null, "", url);
    };
    tabs.innerHTML = groups
        .map(([key, label, items]) => {
            const late = items.filter((b) => Market.late(b)).length;
            return `<button type="button" role="tab" data-tab="${key}">${label}<span>${items.length}</span>${late ? `<span class="tl-tab-late">${late} quá giờ</span>` : ""}</button>`;
        })
        .join("");
    tabs.addEventListener("click", (event) => {
        const button = event.target.closest("[data-tab]");
        if (button) show(button.dataset.tab);
    });
    show(preferred);
});
