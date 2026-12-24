// Lịch trống của xe: ngày kín bị gạch, ngày kín một phần tô chéo, ngày lễ có chấm. Bấm hai lần để chọn ngày nhận và ngày trả.
const CarCalendar = (() => {
    const pad = (n) => String(n).padStart(2, "0");
    const key = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`;
    const nextDay = (day) => new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

    // Trạng thái một ngày theo các khoảng đã kín (chuỗi giờ Việt Nam, so sánh trực tiếp được).
    function dayState(day, busy) {
        const from = `${day}T00:00:00`;
        const to = `${nextDay(day)}T00:00:00`;
        let state = "free";
        for (const range of busy) {
            if (range.start < to && range.end > from) {
                if (range.start <= from && range.end >= to) return "busy";
                state = "part";
            }
        }
        return state;
    }

    function month(year, index, { today, last, busy, holidays, start, end }) {
        const total = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
        const offset = (new Date(Date.UTC(year, index, 1)).getUTCDay() + 6) % 7;
        let html = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((name) => `<span>${name}</span>`).join("") + "<i></i>".repeat(offset);
        for (let day = 1; day <= total; day++) {
            const value = key(year, index, day);
            const state = dayState(value, busy);
            const off = value < today || value > last || state === "busy";
            const holiday = holidays.get(value);
            const classes = ["cal-day", state === "busy" ? "is-busy" : state === "part" ? "is-part" : "", holiday ? "is-holiday" : "", value === start || value === end ? "is-edge" : start && end && value > start && value < end ? "is-in" : ""].filter(Boolean).join(" ");
            const label = `${day}/${index + 1}${state === "busy" ? ", đã kín" : state === "part" ? ", kín một phần ngày" : ""}${holiday ? `, ${holiday}` : ""}`;
            html += `<button type="button" class="${classes}" data-day="${value}"${off ? " disabled" : ""} aria-label="${label}"${holiday ? ` title="${holiday}"` : ""}>${day}</button>`;
        }
        return `<div class="cal-month"><h3>Tháng ${index + 1}, ${year}</h3><div class="cal-grid">${html}</div></div>`;
    }

    // onPick(ngày nhận, ngày trả) được gọi khi khách chọn xong hai ngày.
    function mount(box, data, { start = "", end = "", onPick } = {}) {
        const state = { today: data.from.slice(0, 10), last: data.to.slice(0, 10), busy: data.busy, holidays: new Map(data.holidays.map((item) => [item.date, item.name])), start, end };
        const base = { year: Number(state.today.slice(0, 4)), month: Number(state.today.slice(5, 7)) - 1 };
        const lastIndex = (Number(state.last.slice(0, 4)) - base.year) * 12 + Number(state.last.slice(5, 7)) - 1 - base.month;
        let shift = 0;
        const at = (step) => [base.year + Math.floor((base.month + step) / 12), (base.month + step) % 12];
        function draw() {
            box.innerHTML = `<div class="cal-head"><h2>Lịch trống</h2><div class="cal-nav"><button type="button" data-step="-1" aria-label="Tháng trước"${shift <= 0 ? " disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m15 5-7 7 7 7"/></svg></button><button type="button" data-step="1" aria-label="Tháng sau"${shift >= lastIndex ? " disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 5 7 7-7 7"/></svg></button></div></div>
                <div class="cal-months">${month(...at(shift), state)}${month(...at(shift + 1), state)}</div>
                <ul class="cal-key"><li><i class="k-busy">12</i>Đã kín</li><li><i class="k-part"></i>Còn trống một phần ngày</li><li><i class="k-holiday"></i>Ngày lễ</li></ul>`;
        }
        box.addEventListener("click", (event) => {
            const step = event.target.closest("[data-step]");
            if (step) {
                shift += Number(step.dataset.step);
                draw();
                box.querySelector(`[data-step="${step.dataset.step}"]:not(:disabled)`)?.focus();
                return;
            }
            const day = event.target.closest("[data-day]")?.dataset.day;
            if (!day) return;
            if (!state.start || state.end || day <= state.start) [state.start, state.end] = [day, ""];
            else state.end = day;
            draw();
            box.querySelector(`[data-day="${day}"]`)?.focus();
            if (state.end) onPick?.(state.start, state.end);
        });
        draw();
        return {
            select(from, to) {
                [state.start, state.end] = [from, to];
                draw();
            },
        };
    }
    return { mount, dayState };
})();
