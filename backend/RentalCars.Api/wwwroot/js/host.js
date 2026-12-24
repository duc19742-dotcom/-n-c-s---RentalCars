// Trang "Hôm nay" của chủ xe: việc cần làm, số liệu chính, chuyến sắp tới và hồ sơ. Lịch ở host-calendar, xe ở host-cars.
const hostState = { bookings: [], blocks: [], cars: [] };

// "Hôm nay 14:00" / "Ngày mai 09:30" / "Quá giờ 25/12 08:00" / "27/12 12:00".
function hostWhen(value) {
    const index = vnDayIndex(value);
    const today = vnDayIndex(new Date());
    const time = Market.date(value);
    const clock = time.split(" ")[0];
    if (toVietnamDate(value) < new Date()) return `Quá giờ · ${time}`;
    return index === today ? `Hôm nay ${clock}` : index === today + 1 ? `Ngày mai ${clock}` : time;
}

// Việc chủ xe cần làm (act) hoặc đang chờ người khác (wait), việc cần làm xếp trước, rồi theo giờ.
function hostTodos() {
    const today = vnDayIndex(new Date());
    const carName = (id) => {
        const car = hostState.cars.find((c) => c.id === id);
        return car ? `${car.brand} ${car.model}` : `Xe #${id}`;
    };
    const items = [];
    const add = (tone, at, title, sub, href) => items.push({ tone, at: at ? toVietnamDate(at).getTime() : 0, when: at ? hostWhen(at) : "", title, sub, href });
    for (const b of hostState.bookings) {
        const href = `./trip.html?id=${b.id}`;
        const car = `${escapeText(carName(b.carId))} · #${b.id}`;
        const who = escapeText(b.customer?.fullName || "Khách");
        if ((b.changeRequests || []).some((c) => c.status === "Pending")) add("act", null, `Khách xin gia hạn · ${car}`, `${who} chờ bạn đồng ý hoặc từ chối`, href);
        if (b.status === "Pending") add("act", b.holdExpiresAt, `Nhận hoặc từ chối đơn · ${car}`, `${who} thuê từ ${Market.date(b.startDate)}; quá hạn đơn tự hủy`, href);
        else if (b.status === "Confirmed" && vnDayIndex(b.startDate) <= today + 1) add("act", b.startDate, `Giao xe · ${car}`, `Kiểm tra xe cùng ${who} rồi lập biên bản giao xe`, href);
        else if (b.status === "AwaitingHandoverConfirmation") add("wait", null, `Chờ khách xác nhận biên bản giao · ${car}`, `${who} đồng ý là chuyến bắt đầu`, href);
        else if (b.status === "InProgress" && vnDayIndex(b.endDate) <= today + 1) add("act", b.endDate, `Nhận lại xe · ${car}`, `Kiểm tra xe cùng ${who} rồi lập biên bản trả xe`, href);
        else if (b.status === "AwaitingReturnConfirmation") add("wait", null, `Chờ khách xác nhận biên bản trả · ${car}`, "Sau 24 giờ hệ thống tự xác nhận", href);
        else if (b.status === "Completed" && (Number(b.rentalDue) || 0) + Math.max(0, (Number(b.extraFees) || 0) - (Number(b.extraPaid) || 0)) > 0)
            add("wait", null, `Khách còn nợ tiền · ${car}`, "Sàn chi tiền cho bạn khi khách trả đủ", href);
    }
    for (const car of hostState.cars) {
        const name = `${escapeText(car.brand)} ${escapeText(car.model)}`;
        if (["Rejected", "Suspended"].includes(car.listingStatus)) add("act", null, `Sửa tin đăng · ${name}`, escapeText(car.listingReviewNote || "Sàn yêu cầu bổ sung thông tin"), `./host-car.html?id=${car.id}`);
        else if (car.listingStatus === "Pending") add("wait", null, `Xe chờ sàn duyệt · ${name}`, "Thường trong 1–2 ngày làm việc", "./host-cars.html");
    }
    return items.sort((x, y) => (x.tone === y.tone ? (x.at || Infinity) - (y.at || Infinity) : x.tone === "act" ? -1 : 1));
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
    const kpis = document.getElementById("hostKpis");
    kpis.innerHTML = `
        <div class="dash-kpi"><span>Thu nhập dự kiến tháng ${now.m + 1}</span><strong>${Market.money(earnings)}</strong><em class="dash-trend">${inMonth.length} chuyến · đã trừ hoa hồng sàn</em></div>
        <div class="dash-kpi"><span>Đã nhận từ sàn</span><strong>${Market.money(report?.paidToHosts || 0)}</strong><em class="dash-trend">${report?.pendingPayouts ? `${Market.money(report.pendingPayouts)} đang chờ chi` : "Không có khoản chờ chi"}</em></div>
        <div class="dash-kpi"><span>Xe đang chạy</span><strong>${running.length}<small> / ${hostState.cars.length} xe</small></strong><em class="dash-trend">${report?.completedTrips ?? 0} chuyến đã hoàn tất</em></div>`;
    kpis.hidden = false;
    const todos = hostTodos();
    document.getElementById("hostTodo").innerHTML = todos.length
        ? todos
              .map((t) => `<a class="host-up host-todo is-${t.tone}" href="${t.href}">${t.when ? `<span class="host-up-when">${escapeText(t.when)}</span>` : ""}<strong>${t.title}</strong><small>${t.sub}</small><span class="trip-chip trip-chip--${t.tone === "act" ? "act" : "wait"}">${t.tone === "act" ? "Cần làm" : "Đang chờ"}</span></a>`)
              .join("")
        : '<p class="trip-empty">Không có việc cần làm. Đơn mới sẽ hiện ở đây và trên chuông thông báo.</p>';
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
    document.getElementById("hostOverview").hidden = false;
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
            text: profile?.status === "Rejected" ? `Hồ sơ chưa được duyệt${profile.reviewNote ? `: ${escapeText(profile.reviewNote)}` : ""}. Sửa thông tin bên dưới rồi gửi lại.` : "Thường trong 1–2 ngày làm việc, có kết quả sẽ báo trên chuông thông báo.",
            done: approved,
            wait: profile?.status === "Pending",
            action: profile?.status === "Rejected" ? '<button type="button" data-setup-jump="hostProfilePanel">Sửa hồ sơ</button>' : "",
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
        ? `<dl class="trip-facts host-facts"><div><dt>Tên hiển thị</dt><dd>${escapeText(profile.displayName)}</dd></div><div><dt>Trạng thái</dt><dd><span class="trip-chip trip-chip--${profile.status === "Approved" ? "live" : profile.status === "Pending" ? "wait" : "danger"}">${escapeText(Market.approval(profile.status))}</span></dd></div><div><dt>Điện thoại</dt><dd>${escapeText(profile.phoneNumber)}</dd></div><div><dt>Nhận tiền</dt><dd>${escapeText(profile.bankName)} · ••••${escapeText(String(profile.bankAccount || "").slice(-4))} · ${escapeText(profile.bankAccountHolder)}</dd></div>${profile.reviewNote ? `<div class="trip-facts-wide"><dt>Ghi chú của sàn</dt><dd>${escapeText(profile.reviewNote)}</dd></div>` : ""}</dl>`
        : '<p class="host-intro">Bạn chưa đăng ký làm chủ xe. Điền thông tin bên dưới để gửi hồ sơ, sàn sẽ duyệt trong 1–2 ngày làm việc.</p>';
    // Đang chờ duyệt, đã duyệt hoặc bị khóa thì không gửi lại được; bị từ chối thì sửa trên thông tin cũ.
    const form = document.getElementById("hostForm");
    if (approved || profile?.status === "Pending") form.hidden = true;
    else if (profile) {
        for (const name of ["displayName", "phoneNumber", "bankName", "bankAccount", "bankAccountHolder"]) form.elements[name].value = profile[name] || "";
        form.querySelector("button").textContent = "Gửi lại hồ sơ";
    }
    renderSetup(profile);
    if (profile) {
        document.getElementById("hostTitle").textContent = `Chào ${profile.displayName}`;
        document.getElementById("hostEyebrow").textContent = "Hôm nay";
    } else {
        // Chưa có hồ sơ: đưa form đăng ký lên đầu trang.
        const panel = document.getElementById("hostProfilePanel");
        panel.parentElement.insertBefore(panel, document.getElementById("hostOverview"));
    }
    const data = await loadHostData({ report: true });
    Object.assign(hostState, data);
    renderSetup(profile, hostState);
    if (data.cars.length) renderOverview(data.report);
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
