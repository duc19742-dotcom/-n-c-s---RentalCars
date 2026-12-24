// Đặt xe 3 bước: lịch và nơi nhận → giấy tờ → thanh toán.
// Lựa chọn được giữ trong phiên trình duyệt, nên đăng nhập hay tải lại giữa chừng không phải nhập lại.
const BookingDraft = {
    KEY: "rc.booking",
    fields: ["carId", "startDate", "endDate", "pickupMethod", "deliveryAddress", "deliveryLatitude", "deliveryLongitude", "promotionCode", "paymentPlan"],
    // Đường dẫn (vừa bấm từ trang xe) được ưu tiên hơn bản nháp; bản nháp của xe khác thì bỏ.
    load(params) {
        let saved = {};
        try {
            saved = JSON.parse(sessionStorage.getItem(BookingDraft.KEY) || "{}");
        } catch {
            /* Bản nháp hỏng: bắt đầu lại. */
        }
        const carId = Number(params.get("carId")) || Number(saved.carId) || 0;
        const draft = { pickupMethod: "AtLocation", paymentPlan: "Deposit", ...(Number(saved.carId) === carId ? saved : {}), carId };
        for (const key of ["startDate", "endDate"]) if (params.get(key)) draft[key] = params.get(key);
        return draft;
    },
    save(draft) {
        try {
            sessionStorage.setItem(BookingDraft.KEY, JSON.stringify(Object.fromEntries(BookingDraft.fields.map((key) => [key, draft[key]]))));
        } catch {
            /* Bộ nhớ phiên bị chặn: vẫn đặt được, chỉ không giữ bản nháp. */
        }
    },
    clear() {
        sessionStorage.removeItem(BookingDraft.KEY);
    },
};

const Booking = (() => {
    const params = new URLSearchParams(location.search);
    const draft = BookingDraft.load(params);
    const money = SiteFormat.money;
    const box = document.getElementById("stepBox");
    const summary = document.getElementById("tripSummary");
    const STEPS = ["Lịch và nơi nhận", "Giấy tờ", "Thanh toán"];
    let car = null;
    let quote = null;
    let quoteError = "";
    let sequence = 0;
    let step = Math.min(3, Math.max(1, Number(params.get("step")) || 1));
    let license = null;
    let profile = null;

    const signedIn = () => !!localStorage.getItem("token");
    const carName = () => `${car.brand} ${car.model}`;
    const pageUrl = (target = step) => `booking.html?${new URLSearchParams({ carId: draft.carId, step: target })}`;
    const showError = (text) => {
        const target = document.getElementById("stepError");
        if (target) target.textContent = text || "";
        if (text) target?.scrollIntoView({ block: "center", behavior: "smooth" });
    };

    // ---------- Báo giá ----------
    async function refreshQuote() {
        const version = ++sequence;
        BookingDraft.save(draft);
        if (draft.pickupMethod === "Delivery" && car.hasLocation && draft.deliveryLatitude == null) {
            quote = null;
            quoteError = "Chọn điểm giao xe trên bản đồ để tính phí.";
            renderSummary();
            return;
        }
        try {
            const result = await Market.api("/car-search/quote", { method: "POST", soft: true, body: JSON.stringify({ carId: draft.carId, startDate: draft.startDate, endDate: draft.endDate, pickupMethod: draft.pickupMethod, deliveryLatitude: draft.deliveryLatitude, deliveryLongitude: draft.deliveryLongitude, promotionCode: draft.promotionCode || "" }) });
            if (version !== sequence) return;
            quote = result;
            quoteError = "";
        } catch (error) {
            if (version !== sequence) return;
            quote = null;
            quoteError = /không còn trống/i.test(error.message) ? "Xe đã kín trong khoảng này. Hãy chọn ngày khác." : error.message;
        }
        renderSummary();
        document.dispatchEvent(new CustomEvent("booking:quote"));
    }
    const payNow = () => (draft.paymentPlan === "Full" ? quote.totalPrice : quote.depositRequired);

    // ---------- Cột tóm tắt ----------
    function renderSummary() {
        const name = escapeText(carName());
        const deposit = { None: "Không cần đặt cọc", Motorbike: "Cọc xe máy kèm giấy tờ khi nhận xe" }[car.depositMethod] || `Cọc ${money(car.securityDeposit)} khi nhận xe, trả lại khi trả xe`;
        document.getElementById("tripGlance").innerHTML = `${CarUI.image(car.imageUrl, "", "72px")}<div><strong>${name}</strong><span>${CarUI.shortDate(draft.startDate)} → ${CarUI.shortDate(draft.endDate)}</span></div><b>${quote ? money(quote.totalPrice) : ""}</b>`;
        summary.innerHTML = `<div class="top">${CarUI.image(car.imageUrl, name, "116px")}<div><strong>${name}${car.year ? ` ${Number(car.year)}` : ""}</strong>${CarUI.reputation(car)}<span class="muted" style="font-size:14px">${escapeText(car.area || car.city)}</span></div></div>
            <div class="body">
                <dl class="when"><div><dt>Nhận xe</dt><dd>${CarUI.shortDate(draft.startDate)}</dd></div><div><dt>Trả xe</dt><dd>${CarUI.shortDate(draft.endDate)}</dd></div><div><dt>Nơi nhận</dt><dd>${draft.pickupMethod === "Delivery" ? escapeText(draft.deliveryAddress || "Giao tận nơi") : "Tự đến lấy xe"}</dd></div></dl>
                ${quote ? `<dl class="lines">${CarUI.quoteLines(quote)}</dl><div class="pay-now"><span>Trả trước</span><span>${money(payNow())}</span></div>` : `<p class="note note--warn">${escapeText(quoteError || "Đang tính tiền…")}</p>`}
                <form class="promo" id="promoForm"><input name="code" maxlength="24" placeholder="Mã ưu đãi" aria-label="Mã ưu đãi của chủ xe" value="${escapeText(draft.promotionCode || "")}" /><button type="submit">Áp dụng</button></form>
                <p class="muted" style="margin:0;font-size:13px">${escapeText(deposit)}.</p>
            </div>`;
    }
    summary.addEventListener("submit", async (event) => {
        event.preventDefault();
        const code = event.target.elements.code.value.trim().toUpperCase();
        draft.promotionCode = code;
        await refreshQuote();
        if (quote?.discountAmount) UI.toast(`Đã giảm ${money(quote.discountAmount)}`);
        else if (code) {
            // Mã sai làm cả báo giá bị từ chối: bỏ mã, báo lý do và tính lại giá thường.
            const reason = quoteError || "Mã ưu đãi chưa áp dụng được";
            draft.promotionCode = "";
            await refreshQuote();
            UI.toast(reason, "error");
        }
    });

    // ---------- Các bước ----------
    function renderStepper() {
        document.getElementById("stepper").innerHTML = STEPS.map((label, index) => `<li class="${index + 1 < step ? "is-done" : ""}"><button type="button" data-goto="${index + 1}"${index + 1 === step ? ' aria-current="step"' : ""}${index + 1 >= step ? " disabled" : ""}><b>Bước ${index + 1}</b>${label}</button></li>`).join("");
    }
    const actions = (label, extra = "") => `<p id="stepError" class="step-error" role="alert"></p><div class="step-actions">${step > 1 ? '<button type="button" class="back" data-goto="' + (step - 1) + '">Quay lại</button>' : "<span></span>"}<button type="submit" class="btn btn-clay" ${extra}>${label}</button></div>`;
    function go(target) {
        step = target;
        history.pushState(null, "", `./${pageUrl()}`);
        render();
        document.querySelector(".checkout").scrollIntoView({ block: "start" });
        box.focus({ preventScroll: true });
    }
    document.querySelector(".checkout").addEventListener("click", (event) => {
        const target = event.target.closest("[data-goto]");
        if (target && !target.disabled) go(Number(target.dataset.goto));
    });
    window.addEventListener("popstate", () => {
        step = Math.min(3, Math.max(1, Number(new URLSearchParams(location.search).get("step")) || 1));
        render();
    });
    function render() {
        renderStepper();
        [renderSchedule, renderPapers, renderPayment][step - 1]();
    }

    // Bước 1
    function renderSchedule() {
        const delivery = car.deliveryEnabled;
        box.innerHTML = `<form id="scheduleForm" novalidate>
            <fieldset><legend>Thời gian thuê</legend><div class="form-row">
                <label class="field">Nhận xe<input name="startDate" type="datetime-local" required value="${escapeText(draft.startDate)}" min="${Market.localNow()}" /></label>
                <label class="field">Trả xe<input name="endDate" type="datetime-local" required value="${escapeText(draft.endDate)}" min="${Market.localNow()}" /></label></div></fieldset>
            <fieldset><legend>Cách nhận xe</legend><div class="choice">
                <label><input type="radio" name="pickupMethod" value="AtLocation"${draft.pickupMethod !== "Delivery" ? " checked" : ""} /><span><strong>Tự đến lấy xe</strong><small>${escapeText(car.area || car.city)}. Địa chỉ chính xác hiện sau khi chuyến được xác nhận.</small></span><em>Miễn phí</em></label>
                <label><input type="radio" name="pickupMethod" value="Delivery"${draft.pickupMethod === "Delivery" ? " checked" : ""}${delivery ? "" : " disabled"} /><span><strong>Giao xe tận nơi</strong><small>${delivery ? `Trong ${Number(car.deliveryMaxKm)} km. Chủ xe mang xe đến và nhận lại tại chỗ bạn.` : "Xe này chưa hỗ trợ giao tận nơi."}</small></span><em>${delivery ? `${money(car.deliveryFeePerKm)}/km` : ""}</em></label></div>
                <div class="delivery" id="deliveryBox" hidden>
                    <div class="row"><label class="field">Địa chỉ giao xe<input name="deliveryAddress" autocomplete="street-address" placeholder="Số nhà, đường, phường/xã, quận/huyện" value="${escapeText(draft.deliveryAddress || "")}" /></label><button type="button" class="btn btn-ghost" id="findAddress">Tìm trên bản đồ</button></div>
                    <div id="deliveryMap" aria-label="Chọn điểm giao xe"></div>
                    <p class="muted" style="margin:8px 0 0;font-size:14px" id="deliveryHint">Bấm vào bản đồ hoặc kéo ghim đến đúng chỗ bạn muốn nhận xe.</p>
                </div></fieldset>
            ${actions("Tiếp tục")}</form>`;
        const form = document.getElementById("scheduleForm");
        const deliveryBox = document.getElementById("deliveryBox");
        const sync = () => {
            draft.pickupMethod = form.elements.pickupMethod.value;
            deliveryBox.hidden = draft.pickupMethod !== "Delivery";
            if (!deliveryBox.hidden && car.hasLocation) openDeliveryMap();
            else document.getElementById("deliveryMap").hidden = !car.hasLocation;
        };
        form.addEventListener("change", (event) => {
            const { name, value } = event.target;
            if (name === "startDate" || name === "endDate") {
                draft[name] = value;
                CarUI.saveDates(draft.startDate, draft.endDate);
            }
            if (name === "deliveryAddress") draft.deliveryAddress = value.trim();
            sync();
            refreshQuote();
        });
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            draft.deliveryAddress = form.elements.deliveryAddress.value.trim();
            if (!draft.startDate || !draft.endDate) return showError("Hãy chọn đủ ngày nhận và ngày trả xe.");
            if (draft.pickupMethod === "Delivery" && !draft.deliveryAddress) return showError("Hãy nhập địa chỉ giao xe để chủ xe tìm đến đúng nơi.");
            await refreshQuote();
            if (!quote) return showError(quoteError);
            go(2);
        });
        sync();
    }

    // Bước 2
    async function renderPapers() {
        if (!signedIn()) {
            const next = encodeURIComponent(pageUrl(2));
            box.innerHTML = `<h2>Đăng nhập để tiếp tục</h2><p class="muted">Xe, ngày giờ và nơi nhận bạn vừa chọn được giữ nguyên.</p>
                <div class="empty-actions"><a class="btn btn-clay" href="./login.html?next=${next}">Đăng nhập</a><a class="btn btn-ghost" href="./register.html?next=${next}">Tạo tài khoản mới</a></div>
                <div style="margin-top:32px" class="step-actions"><button type="button" class="back" data-goto="1">Quay lại</button></div>`;
            return;
        }
        box.innerHTML = '<p class="muted">Đang tải hồ sơ…</p>';
        try {
            [license, profile] = await Promise.all([Market.api("/driver-license/me"), Market.api("/user/me")]);
        } catch (error) {
            box.innerHTML = `<p class="step-error">${escapeText(error.message)}</p>`;
            return;
        }
        if (step !== 2) return;
        const status = license?.status || "NotSubmitted";
        const ready = ["Approved", "Pending"].includes(status);
        const today = Market.localNow().slice(0, 10);
        const phone = `<fieldset><legend>Liên hệ</legend><div class="form-row"><label class="field">Số điện thoại<input name="phoneNumber" type="tel" inputmode="tel" autocomplete="tel" required pattern="[0-9+ ]{9,15}" value="${escapeText(profile.phoneNumber || "")}" placeholder="Để chủ xe gọi khi giao xe" /></label></div></fieldset>`;
        const papers = ready
            ? `<fieldset><legend>Giấy phép lái xe</legend><p class="note${status === "Approved" ? " note--ok" : ""}">${status === "Approved" ? `Giấy phép hạng ${escapeText(license.licenseClass)} của bạn đã được duyệt.` : "Hồ sơ của bạn đang được duyệt. Bạn vẫn đặt xe được, chúng tôi sẽ duyệt xong trước giờ nhận xe."}</p></fieldset>`
            : `<fieldset><legend>Giấy phép lái xe</legend>${status === "Rejected" ? `<p class="note note--warn">Lần gửi trước chưa đạt: ${escapeText(license.rejectionReason || "ảnh chưa rõ")}. Hãy gửi lại.</p>` : ""}
                <div class="form-row">
                    <label class="photo-pick"><span><strong>Mặt trước</strong>Chụp rõ, đủ bốn góc</span><input type="file" name="front" accept="image/*" aria-label="Ảnh mặt trước giấy phép" /></label>
                    <label class="photo-pick"><span><strong>Mặt sau</strong>Chụp rõ, đủ bốn góc</span><input type="file" name="back" accept="image/*" aria-label="Ảnh mặt sau giấy phép" /></label>
                    <label class="field">Họ và tên trên giấy phép<input name="fullName" required maxlength="150" autocomplete="name" value="${escapeText(license?.fullName || profile.fullName || "")}" /></label>
                    <label class="field">Số giấy phép<input name="licenseNumber" required maxlength="20" inputmode="numeric" value="${escapeText(license?.licenseNumber || "")}" /></label>
                    <label class="field">Hạng<select name="licenseClass" required>${["B", "B1", "B2", "C1", "C", "D1", "D2", "D"].map((item) => `<option${(license?.licenseClass || "B2") === item ? " selected" : ""}>${item}</option>`).join("")}</select></label>
                    <label class="field">Ngày hết hạn<input name="expiresOn" type="date" required min="${today}" value="${escapeText((license?.expiresOn || "").slice(0, 10))}" /></label>
                    <label class="field">Ngày sinh<input name="dateOfBirth" type="date" required max="${today}" value="${escapeText((license?.dateOfBirth || profile.dateOfBirth || "").slice(0, 10))}" /></label>
                </div>
                <p class="muted" style="margin:14px 0 0;font-size:14px">Ảnh chỉ nhân viên duyệt hồ sơ xem được. Bạn chỉ phải gửi một lần.</p></fieldset>`;
        box.innerHTML = `<form id="papersForm" novalidate>${papers}${phone}${actions("Tiếp tục")}</form>`;
        const form = document.getElementById("papersForm");
        form.addEventListener("change", (event) => {
            const file = event.target.type === "file" && event.target.files?.[0];
            if (!file) return;
            const holder = event.target.closest(".photo-pick");
            holder.querySelector("img")?.remove();
            const image = new Image();
            image.alt = "";
            image.src = URL.createObjectURL(file);
            holder.append(image);
        });
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!form.checkValidity()) {
                form.reportValidity();
                return showError("Hãy điền đủ các ô còn thiếu.");
            }
            const button = form.querySelector("button[type=submit]");
            const front = form.elements.front?.files?.[0];
            const back = form.elements.back?.files?.[0];
            if (!ready && ((!front && !license?.frontImageUrl) || (!back && !license?.backImageUrl))) return showError("Hãy chọn ảnh cả hai mặt giấy phép lái xe.");
            button.disabled = true;
            button.textContent = ready ? "Đang lưu…" : "Đang gửi ảnh…";
            try {
                if (!ready) {
                    const data = Object.fromEntries(new FormData(form));
                    await Market.post("/driver-license/submit", {
                        licenseClass: data.licenseClass,
                        expiresOn: data.expiresOn,
                        licenseNumber: data.licenseNumber.trim(),
                        fullName: data.fullName.trim(),
                        dateOfBirth: data.dateOfBirth,
                        frontImageUrl: front ? await Market.upload(front) : license.frontImageUrl,
                        backImageUrl: back ? await Market.upload(back) : license.backImageUrl,
                    });
                }
                const phoneNumber = form.elements.phoneNumber.value.trim();
                if (phoneNumber !== (profile.phoneNumber || ""))
                    await Market.put("/user/me", { fullName: profile.fullName, phoneNumber, dateOfBirth: profile.dateOfBirth, gender: profile.gender || "", avatarUrl: profile.avatarUrl || "", address: profile.address || "" });
                go(3);
            } catch (error) {
                showError(error.message);
                button.disabled = false;
                button.textContent = "Tiếp tục";
            }
        });
    }

    // Bước 3
    async function renderPayment() {
        if (!signedIn()) return go(2);
        box.innerHTML = '<p class="muted">Đang kiểm tra giá…</p>';
        await refreshQuote();
        if (step !== 3) return;
        if (!quote) {
            box.innerHTML = `<p class="note note--warn">${escapeText(quoteError)}</p><div class="step-actions"><button type="button" class="back" data-goto="1">Đổi lịch hoặc nơi nhận</button></div>`;
            return;
        }
        const rest = quote.totalPrice - quote.depositRequired;
        box.innerHTML = `<form id="paymentForm" novalidate>
            <fieldset><legend>Cách thanh toán</legend><div class="choice">
                <label><input type="radio" name="paymentPlan" value="Deposit"${draft.paymentPlan !== "Full" ? " checked" : ""} /><span><strong>Trả trước ${Number(quote.depositPercent)}% để giữ xe</strong><small>Còn ${money(rest)} trả sau, hoặc trả chủ xe khi nhận xe</small></span><em>${money(quote.depositRequired)}</em></label>
                <label><input type="radio" name="paymentPlan" value="Full"${draft.paymentPlan === "Full" ? " checked" : ""} /><span><strong>Trả hết một lần</strong><small>Khi nhận xe không phải trả thêm tiền thuê</small></span><em>${money(quote.totalPrice)}</em></label></div></fieldset>
            <fieldset><legend>Tiếp theo sẽ thế nào?</legend><p class="note">${quote.instantBook ? `Xe này đặt nhanh. Bạn quét mã QR để thanh toán, tiền về là chuyến được xác nhận ngay.` : "Yêu cầu được gửi cho chủ xe. Khi chủ xe đồng ý, bạn nhận thông báo và email để thanh toán. Lúc này bạn chưa phải trả tiền."}</p></fieldset>
            <fieldset><label class="agree"><input type="checkbox" name="terms" /><span>Tôi đồng ý với <a class="link" href="./policies.html" target="_blank" rel="noopener">điều kiện thuê xe</a>, <a class="link" href="./car-details.html?carId=${Number(draft.carId)}#chinh-sach-huy" target="_blank" rel="noopener">chính sách hủy</a> và quy định của chủ xe.</span></label></fieldset>
            ${actions(quote.instantBook ? "Đặt xe và thanh toán" : "Gửi yêu cầu thuê")}</form>`;
        const form = document.getElementById("paymentForm");
        form.elements.paymentPlan.forEach((input) =>
            input.addEventListener("change", () => {
                draft.paymentPlan = form.elements.paymentPlan.value;
                BookingDraft.save(draft);
                renderSummary();
            }),
        );
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!form.elements.terms.checked) return showError("Hãy đánh dấu đồng ý với điều kiện thuê xe.");
            const button = form.querySelector("button[type=submit]");
            button.disabled = true;
            const agreed = quote.totalPrice;
            try {
                // Báo giá chỉ có hiệu lực vài phút: lấy lại, nếu tổng tiền đổi thì để khách xem rồi mới đặt.
                if (new Date(quote.validUntil) <= new Date(Date.now() + 15000)) await refreshQuote();
                if (!quote) throw new Error(quoteError);
                if (quote.totalPrice !== agreed) throw new Error("Tổng tiền vừa thay đổi. Hãy xem lại rồi bấm đặt lần nữa.");
                const booking = await Market.post("/bookings", {
                    carId: draft.carId, startDate: draft.startDate, endDate: draft.endDate,
                    pickupMethod: draft.pickupMethod, deliveryAddress: draft.deliveryAddress || null, deliveryLatitude: draft.deliveryLatitude, deliveryLongitude: draft.deliveryLongitude,
                    promotionCode: draft.promotionCode || "", paymentPlan: draft.paymentPlan,
                    expectedTotal: quote.totalPrice, quoteFingerprint: quote.fingerprint, policyVersion: quote.policyVersion, acceptedTerms: true,
                });
                BookingDraft.clear();
                location.href = `./trip.html?id=${booking.id}&moi=1`;
            } catch (error) {
                await refreshQuote();
                showError(error.message);
                button.disabled = false;
            }
        });
    }

    // ---------- Bản đồ chọn điểm giao ----------
    const openDeliveryMap = () =>
        PlacePicker.open({
            element: "deliveryMap",
            button: document.getElementById("findAddress"),
            address: () => document.querySelector("#scheduleForm [name=deliveryAddress]").value.trim(),
            point: draft.deliveryLatitude != null ? [draft.deliveryLatitude, draft.deliveryLongitude] : null,
            center: [car.lat, car.lng],
            area: { lat: car.lat, lng: car.lng, label: "Khu vực đậu xe" },
            title: "Điểm giao xe",
            onPick({ lat, lng }) {
                draft.deliveryLatitude = lat;
                draft.deliveryLongitude = lng;
                refreshQuote();
            },
        }).catch((error) => showError(error.message));

    async function start() {
        const fail = (title, text) => {
            document.querySelector(".checkout").innerHTML = `<div class="empty"><h1 class="h3">${title}</h1><p>${text}</p><div class="empty-actions"><a class="btn btn-dark" href="./cars.html">Chọn xe</a></div></div>`;
        };
        if (!draft.carId) return fail("Bạn chưa chọn xe", "Hãy chọn xe và ngày thuê trước khi đặt.");
        try {
            car = await Market.api(`/cars/${draft.carId}`, { soft: true });
        } catch (error) {
            return fail("Không mở được trang đặt xe", escapeText(error.message));
        }
        const now = Market.localNow();
        if (!(draft.startDate > now && draft.endDate > draft.startDate)) Object.assign(draft, CarUI.savedDates() || CarUI.defaultDates());
        if (!car.deliveryEnabled) draft.pickupMethod = "AtLocation";
        document.title = `Đặt ${carName()} — Rental Cars`;
        document.getElementById("bookingTitle").textContent = `Đặt ${carName()}`;
        document.getElementById("backToCar").href = `./car-details.html?${new URLSearchParams({ carId: draft.carId, startDate: draft.startDate, endDate: draft.endDate })}`;
        renderSummary();
        render();
        if (step !== 3) refreshQuote();
    }
    return { start, draft };
})();
Booking.start();
