// Tăng cường giao diện dùng chung, không đổi logic từng trang:
// thông báo nổi, bảng (tìm kiếm, lọc, phân trang, thẻ trên điện thoại), ngăn trượt cho form quản trị,
// lịch chọn ngày (flatpickr), báo lỗi ngay dưới ô nhập, vùng kéo-thả ảnh và thanh lưu dính ở đáy form.
(() => {
    const page = window.location.pathname.split("/").pop() || "index.html";
    const isApp = () => document.body.classList.contains("app");

    /* ---------- 1. Thông báo nổi ---------- */
    // Trang cũ ghi kết quả vào #message / #marketMessage ở đầu trang. Ô nằm ngoài form được chuyển thành thông báo nổi.
    const watchedMessages = new WeakSet();
    function messageType(element) {
        const hint = `${element.className} ${element.style.color || ""}`;
        if (/error|danger|red/.test(hint)) return "error";
        if (/success|green/.test(hint)) return "success";
        return "info";
    }
    function watchMessages() {
        document.querySelectorAll("#message, #marketMessage, .form-message").forEach((element) => {
            if (watchedMessages.has(element)) return;
            watchedMessages.add(element);
            const inline = element.closest("form, .auth-panel, .form-card, .profile-card, .drawer-body, .booking, .modal, .license-card");
            if (inline) return;
            element.classList.add("is-toasted");
            let last = "";
            new MutationObserver(() => {
                const text = element.textContent.trim();
                if (!text) {
                    last = "";
                    return;
                }
                const type = messageType(element);
                const key = `${type}:${text}`;
                if (key === last) return;
                last = key;
                UI.toast(text, type);
                document.dispatchEvent(new CustomEvent("site:message", { detail: { text, type } }));
                setTimeout(() => (last = ""), 1500);
            }).observe(element, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["class", "style"] });
        });
    }

    /* ---------- 2. Bảng ---------- */
    const tableState = new Map();
    const PAGE_SIZE = 10;
    function tableKey(table) {
        const holder = table.closest("[id]");
        return `${page}#${holder ? holder.id : "table"}`;
    }
    function rowMenu(cell) {
        const actions = [...cell.children].filter((child) => child.matches("a, button"));
        if (actions.length < 3 || !HTMLElement.prototype.hasOwnProperty("popover")) return;
        const id = `row-menu-${Math.random().toString(36).slice(2, 9)}`;
        const menu = document.createElement("div");
        menu.className = "row-menu";
        menu.id = id;
        menu.setAttribute("popover", "");
        actions.forEach((action) => menu.appendChild(action));
        const trigger = document.createElement("button");
        trigger.type = "button";
        trigger.className = "row-menu-trigger";
        trigger.setAttribute("popovertarget", id);
        trigger.setAttribute("aria-label", "Thao tác");
        trigger.innerHTML = "<span></span><span></span><span></span>";
        cell.append(trigger, menu);
        menu.addEventListener("beforetoggle", (event) => {
            if (event.newState !== "open") return;
            const rect = trigger.getBoundingClientRect();
            menu.style.top = `${Math.min(rect.bottom + 6, window.innerHeight - 220)}px`;
            menu.style.left = `${Math.max(12, rect.right - 220)}px`;
        });
        menu.addEventListener("click", (event) => {
            if (event.target.closest("a, button")) menu.hidePopover();
        });
    }
    function enhanceTable(table) {
        table.dataset.enhanced = "1";
        const body = table.tBodies[0];
        const head = table.tHead?.rows[0];
        if (!body || !head) return;
        const labels = [...head.cells].map((cell) => cell.textContent.trim());
        const rows = [...body.rows];
        rows.forEach((row) => [...row.cells].forEach((cell, index) => labels[index] && (cell.dataset.label = labels[index])));
        table.classList.add("is-enhanced");
        if (table.querySelector("td.table-actions")) {
            table.classList.add("has-actions");
            table.querySelectorAll("td.table-actions").forEach(rowMenu);
        }
        if (rows.length < 6) return;

        const key = tableKey(table);
        const state = tableState.get(key) || { query: "", status: "", page: 1 };
        tableState.set(key, state);
        const statusOf = (row) => row.querySelector(".table-status, .status-badge, .risk-badge, .gps-badge")?.textContent.trim() || "";
        const statuses = [...new Set(rows.map(statusOf).filter(Boolean))];
        const shell = table.closest(".data-table-shell, .market-table") || table;
        const toolbar = document.createElement("div");
        toolbar.className = "table-toolbar";
        toolbar.innerHTML = `
            <label class="table-search"><span class="sr-only">Tìm trong bảng</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
                <input type="search" placeholder="Tìm trong ${rows.length} dòng…" value="${escapeText(state.query)}" data-no-picker />
            </label>
            ${statuses.length > 1 ? `<label class="table-filter"><span class="sr-only">Lọc trạng thái</span><select><option value="">Tất cả trạng thái</option>${statuses.map((status) => `<option${status === state.status ? " selected" : ""}>${escapeText(status)}</option>`).join("")}</select></label>` : ""}
            <span class="table-count" aria-live="polite"></span>`;
        const pager = document.createElement("div");
        pager.className = "table-pager";
        shell.before(toolbar);
        shell.after(pager);

        const apply = () => {
            const query = state.query.toLowerCase();
            const matched = rows.filter((row) => (!query || row.textContent.toLowerCase().includes(query)) && (!state.status || statusOf(row) === state.status));
            const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
            state.page = Math.min(state.page, pages);
            const start = (state.page - 1) * PAGE_SIZE;
            rows.forEach((row) => (row.hidden = true));
            matched.slice(start, start + PAGE_SIZE).forEach((row) => (row.hidden = false));
            toolbar.querySelector(".table-count").textContent = matched.length === rows.length ? `${rows.length} dòng` : `${matched.length} / ${rows.length} dòng`;
            pager.hidden = pages < 2;
            pager.innerHTML = `<button type="button" data-page="prev"${state.page === 1 ? " disabled" : ""} aria-label="Trang trước">‹</button><span>Trang ${state.page} / ${pages}</span><button type="button" data-page="next"${state.page === pages ? " disabled" : ""} aria-label="Trang sau">›</button>`;
            let empty = shell.parentElement.querySelector(":scope > .table-empty");
            if (!matched.length && !empty) shell.insertAdjacentHTML("afterend", '<p class="table-empty">Không có dòng nào khớp bộ lọc.</p>');
            if (matched.length && empty) empty.remove();
        };
        toolbar.querySelector("input").addEventListener("input", (event) => {
            state.query = event.target.value.trim();
            state.page = 1;
            apply();
        });
        toolbar.querySelector("select")?.addEventListener("change", (event) => {
            state.status = event.target.value;
            state.page = 1;
            apply();
        });
        pager.addEventListener("click", (event) => {
            const button = event.target.closest("[data-page]");
            if (!button) return;
            state.page += button.dataset.page === "next" ? 1 : -1;
            apply();
            shell.scrollIntoView({ block: "nearest", behavior: "smooth" });
        });
        apply();
    }
    function enhanceTables() {
        if (!isApp()) return;
        document.querySelectorAll(":is(.container, .page-shell) table:not([data-enhanced]):not(.sr-only)").forEach(enhanceTable);
    }

    /* ---------- 3. Ngăn trượt cho form thêm/sửa ở trang quản trị ---------- */
    const drawerPages = {
        "admin-cars.html": { panel: ".admin-form-shell", add: "Thêm xe", title: "Thông tin xe", onNew: () => window.resetForm?.(), edit: '[onclick^="editCar"]', editTitle: "Sửa thông tin xe", cancel: "#cancelEditButton" },
        "admin-employees.html": { panel: ".employee-form-card", add: "Thêm nhân viên", title: "Thêm tài khoản nhân viên" },
        "admin-contracts.html": { panel: ".contract-form-card", add: "Tạo hợp đồng", title: "Tạo hợp đồng thuê xe" },
        "admin-handover.html": { panel: ".handover-form-card", add: "Tạo biên bản bàn giao", title: "Biên bản bàn giao xe" },
        "admin-return.html": { panel: ".return-form-card", add: "Ghi nhận trả xe", title: "Biên bản trả xe" },
    };
    function setupDrawer() {
        const config = drawerPages[page];
        const panel = config && document.querySelector(config.panel);
        if (!panel) return;
        const form = panel.querySelector("form");
        const heading = panel.querySelector("h2, h3");
        if (heading) {
            heading.hidden = true;
            const eyebrow = heading.previousElementSibling;
            if (eyebrow?.matches(".eyebrow, .section-heading__eyebrow, .page-kicker")) eyebrow.hidden = true;
        }
        const drawer = document.createElement("dialog");
        drawer.className = "drawer";
        drawer.setAttribute("aria-labelledby", "drawerTitle");
        drawer.innerHTML = `<div class="drawer-head"><h2 id="drawerTitle"></h2><button type="button" class="drawer-close" aria-label="Đóng">×</button></div><div class="drawer-body"></div>`;
        drawer.querySelector(".drawer-body").appendChild(panel);
        document.body.appendChild(drawer);
        document.body.classList.add("has-drawer");
        const title = drawer.querySelector("#drawerTitle");
        const open = (text) => {
            title.textContent = text || config.title;
            if (!drawer.open) drawer.showModal();
            drawer.querySelector(".drawer-body").scrollTop = 0;
            setTimeout(() => panel.querySelector("input:not([type=hidden]), select, textarea")?.focus(), 60);
        };
        const close = () => {
            if (!drawer.open) return;
            drawer.classList.add("is-leaving");
            setTimeout(() => {
                drawer.classList.remove("is-leaving");
                drawer.close();
            }, 220);
        };
        drawer.querySelector(".drawer-close").addEventListener("click", close);
        drawer.addEventListener("cancel", (event) => {
            event.preventDefault();
            close();
        });
        drawer.addEventListener("click", (event) => event.target === drawer && close());
        if (config.cancel) document.querySelector(config.cancel)?.addEventListener("click", close);

        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-dark page-add";
        button.innerHTML = `<span aria-hidden="true">+</span> ${escapeText(config.add)}`;
        button.addEventListener("click", () => {
            if (config.onNew) config.onNew();
            else form?.reset();
            open(config.title);
        });
        const header = document.querySelector(".page-header");
        const badge = header?.querySelector(".page-badge");
        if (badge) badge.replaceWith(button);
        else if (header) header.appendChild(button);
        else panel.closest(".container, .page-shell")?.prepend(button);

        if (config.edit) document.addEventListener("click", (event) => event.target.closest(config.edit) && open(config.editTitle));
        // Lưu thành công thì đóng ngăn; lỗi thì giữ để sửa.
        document.addEventListener("site:message", (event) => {
            if (drawer.open && event.detail.type === "success") close();
        });
    }

    /* ---------- 4. Lịch chọn ngày (flatpickr) ---------- */
    let flatpickrLoading = null;
    function loadFlatpickr() {
        if (flatpickrLoading) return flatpickrLoading;
        if (window.flatpickr?.l10ns?.vn) return Promise.resolve();
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "./vendor/flatpickr/flatpickr.min.css";
        document.head.appendChild(css);
        const load = (src) =>
            new Promise((resolve, reject) => {
                const script = document.createElement("script");
                script.src = src;
                script.onload = resolve;
                script.onerror = reject;
                document.head.appendChild(script);
            });
        flatpickrLoading = load("./vendor/flatpickr/flatpickr.min.js").then(() => load("./vendor/flatpickr/vn.js"));
        return flatpickrLoading;
    }
    function pairEnd(input) {
        const scope = input.form || input.closest("section, .search, .dates, .market-panel") || document;
        const name = `${input.name || ""} ${input.id || ""}`;
        if (!/start|from|begin/i.test(name)) return null;
        return [...scope.querySelectorAll('input[type="datetime-local"], input[type="date"], input[data-picker]')].find((other) => other !== input && /end|to\b|until/i.test(`${other.name || ""} ${other.id || ""}`));
    }
    function setupPicker(input) {
        if (input._flatpickr || input.dataset.noPicker !== undefined) return;
        const withTime = input.type === "datetime-local" || input.dataset.picker === "datetime";
        input.dataset.picker = withTime ? "datetime" : "date";
        const instance = window.flatpickr(input, {
            locale: window.flatpickr.l10ns?.vn || "default",
            enableTime: withTime,
            time_24hr: true,
            minuteIncrement: 30,
            dateFormat: withTime ? "Y-m-d\\TH:i" : "Y-m-d",
            altInput: true,
            altFormat: withTime ? "H:i · d/m/Y" : "d/m/Y",
            minDate: input.min || null,
            maxDate: input.max || null,
            defaultDate: input.value || null,
            monthSelectorType: "static",
            disableMobile: false,
            onReady: (_, __, fp) => {
                fp.altInput.placeholder = input.placeholder || (withTime ? "Chọn ngày giờ" : "Chọn ngày");
                fp.calendarContainer.classList.add("site-picker");
                // Nhãn của ô gốc (đã ẩn) chuyển sang ô hiển thị để trình đọc màn hình và cú nhấp vào nhãn vẫn đúng.
                const label = input.labels?.[0];
                if (label) fp.altInput.setAttribute("aria-label", label.textContent.trim());
                if (input.id) {
                    fp.altInput.id = `${input.id}Display`;
                    document.querySelectorAll(`label[for="${input.id}"]`).forEach((item) => (item.htmlFor = fp.altInput.id));
                }
            },
        });
        // Script của trang vẫn gán input.value như với ô ngày gốc (ví dụ khi nạp dữ liệu để sửa):
        // chặn lệnh gán để ô hiển thị của lịch đổi theo. Lịch tự gán giá trị thì bỏ qua để không lặp.
        const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
        const initial = native.get.call(input);
        Object.defineProperty(input, "value", {
            configurable: true,
            get() {
                return native.get.call(this);
            },
            set(next) {
                native.set.call(this, next);
                const text = String(next ?? "");
                const current = instance.selectedDates[0] ? instance.formatDate(instance.selectedDates[0], instance.config.dateFormat) : "";
                if (text === current) return;
                if (!text) instance.clear(false);
                else instance.setDate(withTime ? text.slice(0, 16) : text.slice(0, 10), false);
            },
        });
        // Ô ẩn không được form.reset() xóa: tự đưa lịch về giá trị ban đầu.
        input.form?.addEventListener("reset", () =>
            setTimeout(() => (initial ? instance.setDate(initial, false) : instance.clear(false))),
        );
        const end = pairEnd(input);
        if (end) {
            input.addEventListener("change", () => {
                const fpEnd = end._flatpickr;
                if (!fpEnd || !input.value) return;
                fpEnd.set("minDate", input.value);
                if (end.value && end.value < input.value) fpEnd.clear();
                if (!end.value) setTimeout(() => fpEnd.open(), 80);
            });
        }
        return instance;
    }
    function initPickers() {
        const inputs = [...document.querySelectorAll('input[type="datetime-local"], input[type="date"]')].filter((input) => !input._flatpickr && input.dataset.noPicker === undefined);
        if (!inputs.length) return;
        loadFlatpickr()
            .then(() => inputs.forEach(setupPicker))
            .catch(() => {
                /* Không tải được thư viện: giữ ô chọn ngày của trình duyệt. */
            });
    }

    /* ---------- 5. Form: lỗi dưới ô nhập, vùng kéo-thả ảnh, thanh lưu ---------- */
    function fieldOf(control) {
        return control._flatpickr?.altInput || control;
    }
    document.addEventListener(
        "invalid",
        (event) => {
            const control = event.target;
            if (!isApp() && !control.closest(".booking, .modal")) return;
            event.preventDefault();
            const field = fieldOf(control);
            field.classList.add("is-invalid");
            field.setAttribute("aria-invalid", "true");
            let note = field.parentElement.querySelector(":scope > .field-error");
            if (!note) {
                note = document.createElement("small");
                note.className = "field-error";
                note.id = `err-${Math.random().toString(36).slice(2, 8)}`;
                field.after(note);
                field.setAttribute("aria-describedby", note.id);
            }
            note.textContent = control.validationMessage;
            const form = control.form;
            if (form && !form.dataset.focusing) {
                form.dataset.focusing = "1";
                field.focus({ preventScroll: true });
                field.scrollIntoView({ block: "center", behavior: "smooth" });
                setTimeout(() => delete form.dataset.focusing, 50);
            }
        },
        true,
    );
    document.addEventListener("input", (event) => clearError(event.target));
    document.addEventListener("change", (event) => clearError(event.target));
    function clearError(control) {
        if (!(control instanceof HTMLElement)) return;
        const field = fieldOf(control);
        if (!field.classList?.contains("is-invalid")) return;
        if (control.checkValidity && !control.checkValidity()) return;
        field.classList.remove("is-invalid");
        field.removeAttribute("aria-invalid");
        field.parentElement.querySelector(":scope > .field-error")?.remove();
    }

    function enhanceFileInputs() {
        if (!isApp()) return;
        document.querySelectorAll('input[type="file"]:not([data-dropzone])').forEach((input) => {
            input.dataset.dropzone = "1";
            const images = /image/.test(input.accept || "image");
            const zone = document.createElement("div");
            zone.className = "dropzone";
            zone.innerHTML = `<div class="dropzone-text"><strong>${images ? "Kéo thả ảnh vào đây" : "Kéo thả tệp vào đây"}</strong><span>hoặc bấm để chọn${input.multiple ? " (chọn được nhiều)" : ""}</span></div><div class="dropzone-previews"></div>`;
            input.before(zone);
            zone.prepend(input);
            const previews = zone.querySelector(".dropzone-previews");
            const render = () => {
                previews.querySelectorAll("img").forEach((img) => URL.revokeObjectURL(img.src));
                const files = [...(input.files || [])];
                zone.classList.toggle("has-files", files.length > 0);
                previews.innerHTML = files
                    .slice(0, 12)
                    .map((file) => (images && file.type.startsWith("image/") ? `<figure><img alt="" src="${URL.createObjectURL(file)}" /><figcaption>${escapeText(file.name)}</figcaption></figure>` : `<figure class="is-file"><figcaption>${escapeText(file.name)}</figcaption></figure>`))
                    .join("");
            };
            input.addEventListener("change", render);
            ["dragenter", "dragover"].forEach((type) => input.addEventListener(type, () => zone.classList.add("is-over")));
            ["dragleave", "drop"].forEach((type) => input.addEventListener(type, () => zone.classList.remove("is-over")));
            input.form?.addEventListener("reset", () => setTimeout(render, 0));
        });
    }

    function stickySaveBars() {
        if (!isApp()) return;
        document.querySelectorAll(":is(.container, .page-shell, .drawer-body) form:not([data-savebar])").forEach((form) => {
            form.dataset.savebar = "1";
            const controls = form.querySelectorAll("input:not([type=hidden]), select, textarea");
            if (controls.length < 7) return;
            const buttons = [];
            let node = form.lastElementChild;
            while (node && (node.matches("button") || node.matches(".form-actions"))) {
                buttons.unshift(node);
                node = node.previousElementSibling;
            }
            if (!buttons.length) return;
            const bar = document.createElement("div");
            bar.className = "form-savebar";
            buttons.forEach((button) => bar.appendChild(button));
            form.appendChild(bar);
        });
    }

    /* ---------- Khởi chạy và theo dõi nội dung được chèn thêm ---------- */
    function run() {
        watchMessages();
        enhanceTables();
        enhanceFileInputs();
        stickySaveBars();
        initPickers();
    }
    function start() {
        setupDrawer();
        run();
        let queued = false;
        new MutationObserver(() => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                run();
            });
        }).observe(document.body, { childList: true, subtree: true });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
})();
