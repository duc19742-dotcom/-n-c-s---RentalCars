// Không gian chủ xe: tổng quan thu nhập, lịch tháng, chuyến sắp tới, xe và hồ sơ.
const HOST_ACTIVE = ["Pending", "AwaitingDeposit", "Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation", "Completed"];
const HOST_EARNING = ["Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation", "Completed"];
const CAR_TONES = ["moss", "clay", "slate", "ochre", "plum"];
const hostState = { month: null, bookings: [], blocks: [], cars: [] };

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

function renderCalendar() {
    const { y, m } = hostState.month;
    const monthName = new Date(Date.UTC(y, m, 1)).toLocaleDateString("vi-VN", { month: "long", year: "numeric", timeZone: "UTC" });
    document.getElementById("hostMonthTitle").textContent = `Lịch ${monthName}`;
    const first = dayIndex(y, m, 1);
    const lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7; // tuần bắt đầu từ thứ Hai
    const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const today = vnDayIndex(new Date());
    const toneOf = new Map(hostState.cars.map((car, index) => [car.id, CAR_TONES[index % CAR_TONES.length]]));
    const nameOf = new Map(hostState.cars.map((car) => [car.id, `${car.brand} ${car.model}`]));
    const events = [
        ...hostState.bookings
            .filter((b) => !["Cancelled", "Expired"].includes(b.status))
            .map((b) => ({ carId: b.carId, from: vnDayIndex(b.startDate), to: vnDayIndex(b.endDate), label: `#${b.id}`, href: `./trip.html?id=${b.id}`, title: `${nameOf.get(b.carId) || "Xe"} · #${b.id} · ${Market.status(b.status)}` })),
        ...hostState.blocks.map((block) => ({ carId: block.carId, from: vnDayIndex(block.startDate), to: vnDayIndex(block.endDate), label: "Chặn", block: true, href: `./host-calendar.html?carId=${block.carId}`, title: `${nameOf.get(block.carId) || "Xe"} · Chặn lịch${block.reason ? ` · ${block.reason}` : ""}` })),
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
    document.getElementById("hostCalendar").innerHTML = `<div class="hc-grid" role="grid"><div class="hc-week">${["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((name) => `<span>${name}</span>`).join("")}</div><div class="hc-days">${cells.join("")}</div></div>`;
    document.getElementById("hostLegend").innerHTML =
        hostState.cars.map((car) => `<span><i class="hc-${toneOf.get(car.id)}"></i>${escapeText(car.brand)} ${escapeText(car.model)}</span>`).join("") +
        '<span><i class="hc-block"></i>Chặn lịch</span>';
}

function renderOverview(report) {
    const now = vnParts(new Date());
    const today = vnDayIndex(new Date());
    const bookings = hostState.bookings;
    const inMonth = bookings.filter((b) => {
        const p = vnParts(b.startDate);
        return p.y === now.y && p.m === now.m && HOST_EARNING.includes(b.status);
    });
    const earnings = inMonth.reduce((total, b) => total + (Number(b.totalPrice) || 0) - (Number(b.commissionAmount) || 0), 0);
    const upcoming = bookings
        .filter((b) => ["Pending", "AwaitingDeposit", "Confirmed", "AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation"].includes(b.status))
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    const running = bookings.filter((b) => ["AwaitingHandoverConfirmation", "InProgress", "AwaitingReturnConfirmation"].includes(b.status));
    const waiting = bookings.filter((b) => b.status === "Pending").length;
    const kpis = document.getElementById("hostKpis");
    kpis.innerHTML = `
        <div class="dash-kpi"><span>Thu nhập dự kiến tháng ${now.m + 1}</span><strong>${Market.money(earnings)}</strong><em class="dash-trend">${inMonth.length} chuyến · đã trừ hoa hồng sàn</em></div>
        <div class="dash-kpi"><span>Đã nhận từ sàn</span><strong>${Market.money(report?.paidToHosts || 0)}</strong><em class="dash-trend">${report?.pendingPayouts ? `${Market.money(report.pendingPayouts)} đang chờ chi` : "Không có khoản chờ chi"}</em></div>
        <div class="dash-kpi"><span>Xe đang chạy</span><strong>${running.length}<small> / ${hostState.cars.length} xe</small></strong><em class="dash-trend">${report?.completedTrips ?? 0} chuyến đã hoàn tất</em></div>
        <div class="dash-kpi${waiting ? " is-alert" : ""}"><span>Đơn chờ bạn duyệt</span><strong>${waiting}</strong><em class="dash-trend">${waiting ? '<a href="./trips.html?mode=host&tab=upcoming">Duyệt ngay →</a>' : "Không có đơn mới"}</em></div>`;
    kpis.hidden = false;
    document.getElementById("hostUpcoming").innerHTML = upcoming.length
        ? upcoming
              .slice(0, 5)
              .map((b) => {
                  const car = hostState.cars.find((c) => c.id === b.carId);
                  const start = vnDayIndex(b.startDate);
                  const when = b.status === "InProgress" ? "Đang chạy" : start === today ? "Hôm nay" : start === today + 1 ? "Ngày mai" : start > today ? `Còn ${start - today} ngày` : "";
                  return `<a class="host-up" href="./trip.html?id=${b.id}"><span class="host-up-when">${when}</span><strong>${escapeText(car ? `${car.brand} ${car.model}` : `Xe #${b.carId}`)}</strong><small>${Market.date(b.startDate)} → ${Market.date(b.endDate)}</small><span class="trip-chip trip-chip--${bookingTone(b.status)}">${escapeText(Market.status(b.status))}</span></a>`;
              })
              .join("")
        : '<p class="trip-empty">Chưa có chuyến nào sắp tới.</p>';
    hostState.month ||= { y: now.y, m: now.m };
    renderCalendar();
    document.getElementById("hostOverview").hidden = false;
}

function renderCars(report) {
    const trips = new Map((report?.cars || []).map((car) => [car.carId, car.completedTrips]));
    const listingTone = { Approved: "live", Pending: "wait", Rejected: "danger", Suspended: "danger" };
    document.getElementById("hostCars").innerHTML = hostState.cars.length
        ? `<div class="host-cars">${hostState.cars
              .map((c) => {
                  const image = safeImageUrl(c.imageUrl) || "./images/car-placeholder.svg";
                  return `<article class="host-car-card">
                <img src="${image}" alt="" loading="lazy" width="320" height="200" onerror="this.src='./images/car-placeholder.svg'">
                <div class="host-car-body">
                    <div class="tl-top"><span class="tl-id">${escapeText(c.licensePlate)}</span><span class="trip-chip trip-chip--${listingTone[c.listingStatus] || "wait"}">${escapeText(c.listingStatus === "Approved" ? "Đang hiển thị" : Market.status(c.listingStatus))}</span></div>
                    <h3>${escapeText(c.brand)} ${escapeText(c.model)}</h3>
                    <p class="trip-muted">${Market.money(c.pricePerDay)}/ngày · ${trips.get(c.id) || 0} chuyến hoàn tất</p>
                    ${c.listingReviewNote ? `<p class="host-car-note">${escapeText(c.listingReviewNote)}</p>` : ""}
                    <p class="market-actions"><a href="./host-car.html?id=${c.id}">Sửa thông tin</a><a href="./host-calendar.html?carId=${c.id}">Lịch &amp; giá</a></p>
                </div>
            </article>`;
              })
              .join("")}</div>`
        : '<div class="tl-empty"><h2>Chưa có xe nào</h2><p>Đăng xe đầu tiên để bắt đầu nhận khách.</p><a class="btn btn-dark" href="./host-car.html">Đăng xe</a></div>';
}

// Hướng dẫn chủ xe mới: các bước tự đánh dấu theo dữ liệu thật, ẩn khi đã thiết lập xong và có đơn đầu tiên.
function renderSetup(profile, data = null) {
    const box = document.getElementById("hostSetup");
    if (!box) return;
    const cars = data?.cars || [];
    const listed = cars.filter((c) => c.listingStatus === "Approved");
    const waitingCar = cars.find((c) => c.listingStatus === "Pending");
    const rejectedCar = cars.find((c) => ["Rejected", "Suspended"].includes(c.listingStatus));
    const hasTrip = (data?.bookings || []).some((b) => !["Cancelled", "Expired"].includes(b.status));
    const calendarSet = (data?.blocks || []).length > 0 || cars.some((c) => Number(c.weekendPrice) > 0);
    const approved = ["Approved", "Suspended"].includes(profile?.status);
    const steps = [
        {
            title: "Gửi hồ sơ chủ xe",
            text: "Tên hiển thị, số điện thoại, tài khoản nhận tiền và ảnh giấy tờ định danh.",
            done: !!profile,
            action: profile ? "" : '<button type="button" data-setup-jump="hostProfilePanel">Điền hồ sơ</button>',
        },
        {
            title: "Sàn duyệt hồ sơ",
            text: profile?.status === "Rejected" ? `Hồ sơ chưa được duyệt${profile.reviewNote ? `: ${escapeText(profile.reviewNote)}` : ""}. Liên hệ hỗ trợ để bổ sung.` : "Thường trong 1–2 ngày làm việc, có kết quả sẽ báo trên chuông thông báo.",
            done: approved,
            wait: profile?.status === "Pending",
            action: profile?.status === "Rejected" ? '<a href="./support.html">Liên hệ hỗ trợ</a>' : "",
        },
        {
            title: "Đăng xe đầu tiên",
            text: "Ảnh xe, giá thuê ngày thường / cuối tuần, hình thức cọc và giới hạn km.",
            done: cars.length > 0,
            action: cars.length ? "" : '<a href="./host-car.html">Đăng xe</a>',
        },
        {
            title: "Xe được duyệt và hiển thị",
            text: rejectedCar ? `${escapeText(rejectedCar.brand)} ${escapeText(rejectedCar.model)} cần sửa${rejectedCar.listingReviewNote ? `: ${escapeText(rejectedCar.listingReviewNote)}` : ""}.` : "Sàn kiểm tra giấy tờ, ảnh và giá trước khi xe xuất hiện trong kết quả tìm kiếm.",
            done: listed.length > 0,
            wait: !listed.length && !!waitingCar,
            action: rejectedCar && !listed.length ? `<a href="./host-car.html?id=${rejectedCar.id}">Sửa tin đăng</a>` : "",
        },
        {
            title: "Đặt lịch & giá",
            text: "Chặn những ngày bạn dùng xe, đặt giá cuối tuần để không bị đặt trùng. Bật Đặt nhanh để khách đặt được ngay.",
            done: calendarSet,
            optional: true,
            action: cars.length && !calendarSet ? `<a href="./host-calendar.html?carId=${cars[0].id}">Mở lịch xe</a>` : "",
        },
        {
            title: "Nhận đơn đầu tiên",
            text: "Đơn mới hiện ở mục Đơn thuê xe và trên chuông. Trả lời sớm giúp xe được xếp hạng cao hơn.",
            done: hasTrip,
            action: "",
        },
    ];
    const required = steps.filter((step) => !step.optional);
    if (data && required.every((step) => step.done)) {
        box.hidden = true;
        return;
    }
    const doneCount = steps.filter((step) => step.done).length;
    const current = steps.findIndex((step) => !step.done && !step.optional);
    box.hidden = false;
    box.innerHTML = `<div class="setup-head"><div><p class="eyebrow">Bắt đầu cho thuê xe</p><h2>${profile ? "Hoàn tất thiết lập để nhận khách" : "6 bước để có chuyến đầu tiên"}</h2></div>
        <div class="setup-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${doneCount}" aria-label="Tiến độ thiết lập"><span style="width:${(doneCount / steps.length) * 100}%"></span></div>
        <p class="setup-count">${doneCount}/${steps.length} bước</p></div>
        <ol class="setup-steps">${steps
            .map((step, index) => {
                const state = step.done ? "is-done" : index === current ? "is-current" : step.wait ? "is-wait" : "";
                const badge = step.done ? "Xong" : step.wait ? "Đang chờ duyệt" : step.optional ? "Nên làm" : index === current ? "Việc tiếp theo" : "";
                return `<li class="${state}"${index === current ? ' aria-current="step"' : ""}><span class="setup-dot" aria-hidden="true">${step.done ? "✓" : index + 1}</span><div class="setup-body"><p class="setup-title"><strong>${step.title}</strong>${badge ? `<span class="setup-badge">${badge}</span>` : ""}</p>${step.done ? "" : `<p class="setup-text">${step.text}</p>`}${!step.done && step.action ? `<div class="setup-action">${step.action}</div>` : ""}</div></li>`;
            })
            .join("")}</ol>`;
}
document.getElementById("hostSetup")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-setup-jump]");
    if (!button) return;
    const target = document.getElementById(button.dataset.setupJump);
    target?.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    target?.querySelector("input")?.focus({ preventScroll: true });
});

Market.run(async () => {
    // Chưa đăng ký thì API trả 204 (không có nội dung), Market.api đọc thành {}.
    const found = await Market.api("/hosts/me");
    const profile = found?.displayName ? found : null;
    const approved = profile?.status === "Approved" || profile?.status === "Suspended";
    document.getElementById("hostProfile").innerHTML = profile
        ? `<dl class="trip-facts host-facts"><div><dt>Tên hiển thị</dt><dd>${escapeText(profile.displayName)}</dd></div><div><dt>Trạng thái</dt><dd><span class="trip-chip trip-chip--${profile.status === "Approved" ? "live" : profile.status === "Pending" ? "wait" : "danger"}">${escapeText(Market.status(profile.status))}</span></dd></div><div><dt>Điện thoại</dt><dd>${escapeText(profile.phoneNumber)}</dd></div><div><dt>Nhận tiền</dt><dd>${escapeText(profile.bankName)} · ••••${escapeText(String(profile.bankAccount || "").slice(-4))} · ${escapeText(profile.bankAccountHolder)}</dd></div>${profile.reviewNote ? `<div class="trip-facts-wide"><dt>Ghi chú của sàn</dt><dd>${escapeText(profile.reviewNote)}</dd></div>` : ""}</dl>`
        : '<p class="host-intro">Bạn chưa đăng ký làm chủ xe. Điền thông tin bên dưới để gửi hồ sơ, sàn sẽ duyệt trong 1–2 ngày làm việc.</p>';
    if (approved) document.getElementById("hostForm").hidden = true;
    renderSetup(profile);
    if (profile) {
        document.getElementById("hostTitle").textContent = `Chào ${profile.displayName}`;
        document.getElementById("hostEyebrow").textContent = "Không gian chủ xe";
    } else {
        // Chưa có hồ sơ: đưa form đăng ký lên đầu trang.
        const panel = document.getElementById("hostProfilePanel");
        panel.parentElement.insertBefore(panel, document.getElementById("hostKpis"));
    }
    const [cars, bookings, report] = await Promise.all([
        Market.api("/hosts/cars"),
        Market.api("/rental-bookings?asHost=true").catch(() => []),
        Market.api("/revenue-report").catch(() => null),
    ]);
    hostState.cars = cars;
    hostState.bookings = Array.isArray(bookings) ? bookings.filter((b) => HOST_ACTIVE.includes(b.status) || ["Cancelled", "Expired"].includes(b.status)) : [];
    const blockLists = await Promise.all(
        cars.map((car) =>
            Market.api(`/host-calendar/${car.id}`)
                .then((blocks) => (Array.isArray(blocks) ? blocks.map((block) => ({ ...block, carId: car.id })) : []))
                .catch(() => []),
        ),
    );
    hostState.blocks = blockLists.flat();
    renderSetup(profile, hostState);
    renderCars(report);
    if (cars.length) renderOverview(report);
});
document.querySelector(".host-month-nav").addEventListener("click", (event) => {
    const button = event.target.closest("[data-month]");
    if (!button || !hostState.month) return;
    const step = Number(button.dataset.month);
    if (step === 0) {
        const now = vnParts(new Date());
        hostState.month = { y: now.y, m: now.m };
    } else {
        const date = new Date(Date.UTC(hostState.month.y, hostState.month.m + step, 1));
        hostState.month = { y: date.getUTCFullYear(), m: date.getUTCMonth() };
    }
    renderCalendar();
});
document.getElementById("hostForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    Market.run(async () => {
        const data = Object.fromEntries(new FormData(form));
        data.acceptTerms = form.acceptTerms.checked;
        data.identityDocumentUrl = await Market.upload(form.identity.files[0]);
        delete data.identity;
        await Market.post("/hosts/register", data);
        location.reload();
    });
});
