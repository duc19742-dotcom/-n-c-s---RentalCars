// Biên bản giao / trả xe dạng checklist: mỗi hạng mục bấm "Ổn" hoặc "Có vấn đề", ảnh chụp theo từng góc.
// Server vẫn nhận các trường văn bản như cũ (condition, accessories, photoUrls): checklist được ghép thành văn bản
// theo một mẫu cố định để mở lại biên bản vẫn đọc ngược được (parse).
const TripChecklist = (() => {
    const ITEMS = [
        ["body", "Thân vỏ & sơn"],
        ["glass", "Kính & gương"],
        ["tyres", "Lốp & mâm"],
        ["lights", "Đèn, còi, gạt mưa"],
        ["dash", "Đèn cảnh báo trên taplo"],
        ["interior", "Nội thất & ghế"],
        ["clean", "Vệ sinh xe"],
    ];
    const ACCESSORIES = ["Chìa khóa / thẻ khởi động", "Đăng ký xe (bản sao)", "Bảo hiểm xe", "Lốp dự phòng", "Bộ dụng cụ / kích", "Bình chữa cháy", "Thẻ thu phí ETC", "Cáp sạc (xe điện)"];
    const SHOTS = [
        ["front", "Đầu xe"],
        ["back", "Đuôi xe"],
        ["left", "Bên trái"],
        ["right", "Bên phải"],
        ["meter", "Đồng hồ km & xăng"],
        ["cabin", "Nội thất"],
    ];
    const MAX_PHOTOS = 12;
    const OK = "Ổn";
    const ISSUE = "Có vấn đề";
    const camera = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

    // "• Lốp & mâm: Có vấn đề – xước mâm trước trái" → { tyres: { issue: true, detail } }; dòng lạ dồn vào ghi chú.
    function parse(text) {
        const result = { checks: {}, extra: [] };
        for (const line of String(text || "").split(/\r?\n/)) {
            const match = line.match(/^•\s*(.+?):\s*(Ổn|Có vấn đề)(?:\s*–\s*(.*))?$/);
            const item = match && ITEMS.find(([, label]) => label === match[1].trim());
            if (item) result.checks[item[0]] = { issue: match[2] === ISSUE, detail: match[3] || "" };
            else if (line.trim()) result.extra.push(line.replace(/^Ghi chú thêm:\s*/, ""));
        }
        return result;
    }

    function checkRow([key, label], state) {
        const issue = !!state?.issue;
        return `<div class="ck-row${issue ? " has-issue" : ""}" data-ck="${key}">
            <span class="ck-label" id="ck-${key}">${label}</span>
            <div class="ck-seg" role="radiogroup" aria-labelledby="ck-${key}">
                <label><input type="radio" name="ck_${key}" value="ok"${issue ? "" : " checked"}><span>${OK}</span></label>
                <label class="ck-bad"><input type="radio" name="ck_${key}" value="issue"${issue ? " checked" : ""}><span>${ISSUE}</span></label>
            </div>
            <input class="ck-detail" name="ckd_${key}" maxlength="200" placeholder="Mô tả: vị trí, mức độ (vd. xước 5 cm cửa sau trái)" value="${escapeText(state?.detail || "")}"${issue ? " required" : " hidden"}>
        </div>`;
    }

    function shotSlot([key, label]) {
        return `<label class="ck-shot" data-shot="${key}">
            <input type="file" name="shot_${key}" accept="image/jpeg,image/png,image/webp" capture="environment" data-dropzone="1">
            <span class="ck-shot-frame">${camera}<img alt="" hidden></span>
            <span class="ck-shot-label">${label}</span>
        </label>`;
    }

    // b: booking; phase: "handover" | "return"; options.isHost quyết định ô tiền/cọc (inspectionChecks ở trip.js).
    function form(b, { isHandover, moneyChecks }) {
        const existing = isHandover ? b.handover : b.returnReport;
        const before = isHandover ? null : b.handover;
        const parsed = parse(existing?.carCondition);
        const accessoriesText = existing?.accessories ?? (before?.accessories || "");
        const owned = ACCESSORIES.filter((name) => accessoriesText.includes(name));
        const otherAccessories = accessoriesText
            .split(/[,;]\s*/)
            .map((part) => part.trim())
            .filter((part) => part && !ACCESSORIES.includes(part))
            .join(", ");
        const fuel = existing?.fuelPercent ?? before?.fuelPercent ?? 100;
        const minKm = before ? Number(before.odometer) || 0 : 0;
        const title = `${existing ? "Sửa" : "Lập"} biên bản ${isHandover ? "giao xe" : "trả xe"}`;
        return `<details class="trip-form-wrap" id="inspectionPanel"${existing ? "" : " open"}>
            <summary><span>${title}</span><small>${existing ? "Đã gửi, khách chưa xác nhận: sửa nếu cần" : "Kiểm tra từng mục, chụp ảnh rồi gửi khách xác nhận"}</small></summary>
            <form id="inspectionForm" class="market-form trip-form ck-form" data-checklist="1" novalidate>
            <fieldset class="ck-block">
                <legend><span class="ck-num">1</span>Đồng hồ &amp; nhiên liệu</legend>
                <div class="market-grid">
                    <label>Số km trên đồng hồ<input name="odometer" type="number" inputmode="numeric" min="${minKm}" max="10000000" required value="${existing?.odometer ?? ""}" placeholder="${before ? `Lúc giao: ${Number(before.odometer).toLocaleString("vi-VN")}` : "vd. 30100"}">${before ? `<small class="ck-hint">Lúc giao xe: ${Number(before.odometer).toLocaleString("vi-VN")} km</small>` : ""}</label>
                    <label>Mức xăng / pin <output class="ck-fuel-out" for="ckFuel">${fuel}%</output><input id="ckFuel" name="fuelPercent" type="range" min="0" max="100" step="5" value="${fuel}">${before ? `<small class="ck-hint">Lúc giao xe: ${before.fuelPercent}%</small>` : ""}</label>
                </div>
            </fieldset>
            <fieldset class="ck-block">
                <legend><span class="ck-num">2</span>Tình trạng xe <small class="ck-count" data-ck-count></small></legend>
                <div class="ck-list">${ITEMS.map((item) => checkRow(item, parsed.checks[item[0]])).join("")}</div>
                <label>Ghi chú thêm về tình trạng<textarea name="conditionExtra" maxlength="1200" rows="2" placeholder="Không bắt buộc">${escapeText(parsed.extra.join("\n"))}</textarea></label>
            </fieldset>
            <fieldset class="ck-block">
                <legend><span class="ck-num">3</span>Phụ kiện &amp; giấy tờ ${before ? '<small class="ck-hint">Đã điền sẵn theo lúc giao xe</small>' : ""}</legend>
                <div class="ck-chips">${ACCESSORIES.map((name) => `<label class="ck-chip"><input type="checkbox" name="acc" value="${escapeText(name)}"${owned.includes(name) ? " checked" : ""}><span>${escapeText(name)}</span></label>`).join("")}</div>
                <label>Khác<input name="accessoriesOther" maxlength="400" value="${escapeText(otherAccessories)}" placeholder="vd. áo mưa, ô, ghế trẻ em"></label>
            </fieldset>
            <fieldset class="ck-block">
                <legend><span class="ck-num">4</span>Ảnh bằng chứng <small class="ck-count" data-shot-count></small></legend>
                <p class="ck-hint">Trên điện thoại, bấm từng ô để mở camera. Nên chụp đủ 6 góc; tối đa ${MAX_PHOTOS} ảnh.</p>
                <div class="ck-shots">${SHOTS.map(shotSlot).join("")}</div>
                <label class="ck-more">Ảnh khác (vết xước cận cảnh, giấy tờ…)<input type="file" name="shot_more" accept="image/jpeg,image/png,image/webp" multiple></label>
            </fieldset>
            ${
                isHandover
                    ? ""
                    : `<fieldset class="ck-block"><legend><span class="ck-num">5</span>Phụ phí (nếu có)</legend>
                <div class="market-grid"><label>Phí trả trễ (₫)<input name="lateFee" type="number" min="0" step="1000" value="${existing?.lateFee ?? b.lateCharge?.amount ?? 0}"${b.lateCharge ? ` max="${Number(b.lateCharge.amount)}"` : ""}><small class="ck-hint">${lateHint(b.lateCharge)}</small></label><label>Phí hư hỏng (₫)<input name="damageFee" type="number" min="0" step="1000" value="${existing?.damageFee ?? 0}"></label></div>
                <p class="ck-hint">Phí vượt km tự tính theo số km. Phí hư hỏng cần ghi căn cứ ở ô ghi chú.</p>
            </fieldset>`
            }
            <label>Ghi chú${isHandover ? "" : " / căn cứ phụ phí"}<textarea name="note" maxlength="2000" rows="2">${escapeText(existing?.note || "")}</textarea></label>
            ${moneyChecks}
            <button class="primary">${existing ? "Gửi lại biên bản cho khách" : "Gửi biên bản cho khách xác nhận"}</button>
        </form></details>`;
    }

    // Phí trễ do hệ thống tính theo giờ trả đã hẹn; chủ xe được giảm hoặc miễn, không được thu cao hơn.
    function lateHint(charge) {
        if (!charge) return "Theo thỏa thuận trong đơn";
        if (!Number(charge.amount)) return charge.minutes > 0 ? `Trễ ${charge.minutes} phút, trong ${charge.graceMinutes} phút miễn phí` : "Khách trả đúng giờ";
        const span = [charge.days ? `${charge.days} ngày` : "", charge.hours ? `${charge.hours} giờ` : ""].filter(Boolean).join(" ");
        return `Trễ ${span}, tính sẵn theo quy định. Bạn có thể giảm hoặc để 0`;
    }

    function shotFiles(form) {
        const files = [];
        for (const [key] of SHOTS) {
            const file = form.elements[`shot_${key}`]?.files?.[0];
            if (file) files.push(file);
        }
        for (const file of form.elements.shot_more?.files || []) files.push(file);
        return files;
    }

    function refreshCounts(form) {
        const issues = form.querySelectorAll('.ck-row input[value="issue"]:checked').length;
        const checkCount = form.querySelector("[data-ck-count]");
        if (checkCount) checkCount.textContent = issues ? `${issues} mục cần lưu ý` : "Tất cả ổn";
        checkCount?.classList.toggle("is-warn", issues > 0);
        const taken = SHOTS.filter(([key]) => form.elements[`shot_${key}`]?.files?.length).length;
        const extra = form.elements.shot_more?.files?.length || 0;
        const shotCount = form.querySelector("[data-shot-count]");
        if (shotCount) shotCount.textContent = `${taken}/${SHOTS.length} góc${extra ? ` + ${extra} ảnh khác` : ""}`;
        shotCount?.classList.toggle("is-done", taken === SHOTS.length);
    }

    // Ghép dữ liệu checklist thành đúng các trường của InspectionDto (trừ photoUrls: trip-forms tải ảnh lên trước).
    function collect(form) {
        const lines = ITEMS.map(([key, label]) => {
            const issue = form.elements[`ck_${key}`]?.value === "issue";
            const detail = String(form.elements[`ckd_${key}`]?.value || "").trim();
            return `• ${label}: ${issue ? ISSUE : OK}${issue && detail ? ` – ${detail}` : ""}`;
        });
        const extra = String(form.elements.conditionExtra?.value || "").trim();
        if (extra) lines.push(`Ghi chú thêm: ${extra}`);
        const accessories = [...form.querySelectorAll('input[name="acc"]:checked')].map((input) => input.value);
        const other = String(form.elements.accessoriesOther?.value || "").trim();
        if (other) accessories.push(other);
        return {
            odometer: Number(form.elements.odometer.value),
            fuelPercent: Number(form.elements.fuelPercent.value),
            condition: lines.join("\n"),
            accessories: accessories.join(", "),
            lateFee: Number(form.elements.lateFee?.value || 0),
            damageFee: Number(form.elements.damageFee?.value || 0),
            note: String(form.elements.note?.value || "").trim(),
            files: shotFiles(form),
            missingShots: SHOTS.filter(([key]) => !form.elements[`shot_${key}`]?.files?.length).map(([, label]) => label),
        };
    }

    // Kiểm tra phía trình duyệt cho đỡ mất công tải ảnh; server vẫn kiểm tra lại toàn bộ.
    async function validate(form, data) {
        if (!form.reportValidity()) return false;
        if (!data.files.length) throw new Error("Cần ít nhất 1 ảnh bằng chứng. Bấm vào ô ảnh để chụp.");
        if (data.files.length > MAX_PHOTOS) throw new Error(`Tối đa ${MAX_PHOTOS} ảnh, bạn đang chọn ${data.files.length}.`);
        if ((data.damageFee > 0 || (data.lateFee > 0 && !form.elements.lateFee.max)) && !data.note) {
            form.elements.note.focus();
            throw new Error("Có phụ phí thì cần ghi căn cứ ở ô Ghi chú.");
        }
        if (data.missingShots.length)
            return UI.confirm(`Còn thiếu ảnh: ${data.missingShots.join(", ")}. Ảnh đủ góc giúp bạn khi có tranh chấp. Vẫn gửi biên bản?`, {
                title: "Chưa chụp đủ góc",
                okText: "Vẫn gửi",
                cancelText: "Chụp thêm",
            });
        return true;
    }

    // Sự kiện dùng chung cho mọi lần dựng lại form (trip.js dựng lại sau mỗi thao tác).
    document.addEventListener("change", (event) => {
        const form = event.target.closest?.("#inspectionForm");
        if (!form) return;
        const radio = event.target.closest('.ck-row input[type="radio"]');
        if (radio) {
            const row = radio.closest(".ck-row");
            const issue = radio.value === "issue";
            const detail = row.querySelector(".ck-detail");
            row.classList.toggle("has-issue", issue);
            detail.hidden = !issue;
            detail.required = issue;
            if (issue) detail.focus();
        }
        const shot = event.target.closest(".ck-shot input");
        if (shot) {
            const img = shot.closest(".ck-shot").querySelector("img");
            if (img.src) URL.revokeObjectURL(img.src);
            const file = shot.files?.[0];
            img.hidden = !file;
            if (file) img.src = URL.createObjectURL(file);
            else img.removeAttribute("src");
            shot.closest(".ck-shot").classList.toggle("has-photo", !!file);
        }
        refreshCounts(form);
    });
    document.addEventListener("input", (event) => {
        if (event.target.id === "ckFuel") event.target.form.querySelector(".ck-fuel-out").textContent = `${event.target.value}%`;
    });

    return { form, collect, validate, refreshCounts, parse, ITEMS, SHOTS };
})();
