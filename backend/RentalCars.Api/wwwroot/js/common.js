// ---------- Phiên đăng nhập ----------
// Phiên hết hạn được bỏ ngay khi mở trang để trang công khai không bị chuyển hướng giữa chừng.
// Phiên còn hạn tự gia hạn khi người dùng quay lại, nên khách thường xuyên không phải đăng nhập lại.
const Session = {
    claims(token) {
        try {
            const part = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
            return JSON.parse(atob(part));
        } catch {
            return null;
        }
    },
    clear() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
    },
    // Còn bao nhiêu mili giây; null khi không đọc được hạn (để máy chủ quyết định).
    remaining(now = Date.now()) {
        const exp = Session.claims(localStorage.getItem("token"))?.exp;
        return exp ? exp * 1000 - now : null;
    },
    async renew() {
        const left = Session.remaining();
        if (left === null) return;
        if (left <= 0) return Session.clear();
        const staff = ["Admin", "Employee"].includes(getCurrentUser()?.role);
        const renewWhenBelow = staff ? 11 * 3600000 : 13 * 86400000;
        if (left > renewWhenBelow) return;
        const token = localStorage.getItem("token");
        try {
            const response = await fetch(`${API_BASE_URL}/auth/refresh`, { method: "POST", headers: { Authorization: `Bearer ${token}` } });
            // Người dùng có thể đã đăng xuất hoặc đổi tài khoản trong lúc chờ.
            if (response.ok && localStorage.getItem("token") === token) localStorage.setItem("token", (await response.json()).token);
        } catch {
            /* Mất mạng: thử lại ở lần mở trang sau. */
        }
    },
};
if (Session.remaining() !== null) Session.renew();

// Cần đăng nhập (API trả 401): xoá phiên cũ, sang trang đăng nhập và nhớ trang đang xem để quay lại.
function goToLogin() {
    const page = window.location.pathname.split("/").pop() || "index.html";
    if (page === "login.html") return;
    const expired = !!localStorage.getItem("token");
    Session.clear();
    const next = encodeURIComponent(page + window.location.search + window.location.hash);
    window.location.href = `./login.html?next=${next}${expired ? "&reason=expired" : ""}`;
}
// Chỉ nhận đường dẫn tới một trang .html của chính web này (chặn chuyển hướng sang trang ngoài).
function safeNextPage(value) {
    return /^[a-z0-9-]+\.html([?#][^\s]*)?$/i.test(String(value || "")) ? `./${value}` : "";
}

// Sau khi đăng nhập / đăng ký: quay lại trang đang xem, nếu không có thì vào nơi làm việc chính của từng vai trò.
function enterApp(result) {
    localStorage.setItem("token", result.token);
    localStorage.setItem("user", JSON.stringify(result.user));
    const home = { Admin: "./admin-dashboard.html", Employee: "./staff-today.html" }[result.user?.role] || "./cars.html";
    window.location.href = safeNextPage(new URLSearchParams(window.location.search).get("next")) || home;
}
// Chuyển qua lại giữa đăng nhập và đăng ký vẫn nhớ trang cần quay về.
function keepNextLinks() {
    const next = new URLSearchParams(window.location.search).get("next");
    if (safeNextPage(next)) document.querySelectorAll("[data-keep-next]").forEach((link) => (link.href += `?next=${encodeURIComponent(next)}`));
}

function logout() {
    Session.clear();
    window.location.href = "./login.html";
}

function getCurrentUser() {
    const userJson = localStorage.getItem("user");
    if (!userJson) return null;

    try {
        return JSON.parse(userJson);
    } catch {
        return null;
    }
}

function getRoleLabel(role) {
    if (role === "Admin") return "Quản trị";
    if (role === "Employee") return "Nhân viên";
    return "Khách hàng";
}

function renderMenu() {
    const menu = document.getElementById("mainMenu");
    if (menu && typeof renderSiteMenu === "function") renderSiteMenu(menu, getCurrentUser(), window.location.pathname);
}

function escapeText(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
    );
}
function safeImageUrl(value) {
    if (!value || !String(value).trim()) return "";
    try {
        const url = new URL(value, window.location.origin);
        return ["http:", "https:"].includes(url.protocol) ? escapeText(url.href) : "";
    } catch {
        return "";
    }
}
async function loadPrivateImage(image, source) {
    if (image.dataset.objectUrl) URL.revokeObjectURL(image.dataset.objectUrl);
    image.removeAttribute("src");
    if (!source || !/^\/api\/uploads\/license\/\d+\/[a-f0-9-]+\.(jpg|jpeg|png|webp)$/i.test(source)) return;
    try {
        const response = await fetch(source, {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        if (!response.ok) return;
        const objectUrl = URL.createObjectURL(await response.blob());
        image.dataset.objectUrl = objectUrl;
        image.src = objectUrl;
        image.classList.add("is-visible");
    } catch {
        image.alt = "Không tải được ảnh GPLX";
    }
}

// ---------- Định dạng dùng chung ----------
// Tiền: "850.000 ₫". Giờ: "23:00 · 11/12/2026" theo giờ Việt Nam; giá trị không có múi giờ được hiểu là giờ Việt Nam.
function formatVnd(value) {
    return `${Number(value || 0).toLocaleString("vi-VN")} ₫`;
}
function toVietnamDate(value) {
    if (!value) return null;
    if (value instanceof Date) return value;
    const text = String(value);
    const iso = /^\d{4}-\d{2}-\d{2}T/.test(text) && !/Z$|[+-]\d{2}:\d{2}$/.test(text) ? `${text}+07:00` : text;
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? null : date;
}
function formatDateTime(value, empty = "—") {
    const date = toVietnamDate(value);
    if (!date) return empty;
    const options = { timeZone: "Asia/Ho_Chi_Minh" };
    const time = date.toLocaleTimeString("vi-VN", { ...options, hour: "2-digit", minute: "2-digit", hour12: false });
    const day = date.toLocaleDateString("vi-VN", { ...options, day: "2-digit", month: "2-digit", year: "numeric" });
    return `${time} · ${day}`;
}
function formatDateOnly(value, empty = "—") {
    const date = toVietnamDate(value);
    return date ? date.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" }) : empty;
}

// ---------- Hộp thoại, form nhanh và thông báo nổi ----------
// Thay cho alert/confirm/prompt của trình duyệt. Môi trường không có DOM (bài test chạy bằng Node) dùng lại hàm gốc.
const UI = (() => {
    const hasDom = () => typeof document !== "undefined" && typeof document.createElement === "function" && !!document.body;
    const legacyPrompt = (label, value) => (typeof prompt === "function" ? prompt(label, value ?? "") : null);
    let toastRegion = null;

    function toast(text, type = "success", options = {}) {
        if (!text) return;
        if (!hasDom()) return;
        if (!toastRegion) {
            toastRegion = document.createElement("div");
            toastRegion.className = "toasts";
            toastRegion.setAttribute("aria-live", "polite");
            // Popover "manual" đưa vùng thông báo lên lớp trên cùng, nổi trên hộp thoại và ngăn trượt đang mở.
            if (typeof toastRegion.showPopover === "function") toastRegion.setAttribute("popover", "manual");
            document.body.appendChild(toastRegion);
        }
        if (typeof toastRegion.showPopover === "function") {
            if (toastRegion.matches(":popover-open")) toastRegion.hidePopover();
            toastRegion.showPopover();
        }
        const item = document.createElement("div");
        item.className = `toast toast--${type}`;
        item.setAttribute("role", type === "error" ? "alert" : "status");
        item.innerHTML = `<span class="toast-dot" aria-hidden="true"></span><p></p><button type="button" class="toast-close" aria-label="Đóng thông báo">×</button>`;
        item.querySelector("p").textContent = text;
        const close = () => {
            item.classList.add("is-leaving");
            setTimeout(() => item.remove(), 250);
        };
        item.querySelector("button").addEventListener("click", close);
        toastRegion.appendChild(item);
        while (toastRegion.children.length > 4) toastRegion.firstElementChild.remove();
        const ms = options.duration ?? (type === "error" ? 9000 : 4500);
        if (ms > 0) setTimeout(close, ms);
    }

    // fields: [{ name, label, type: "text|number|textarea|select|stars", value, required, placeholder, min, max, options: [[value, label]] , hint }]
    function form(title, fields, options = {}) {
        if (!hasDom()) {
            const result = {};
            for (const field of fields) {
                const answer = legacyPrompt(field.label, field.value);
                if (answer === null) return Promise.resolve(null);
                result[field.name] = field.type === "number" ? Number(answer) : answer;
            }
            return Promise.resolve(result);
        }
        return new Promise((resolve) => {
            const dialog = document.createElement("dialog");
            dialog.className = `modal${options.danger ? " modal--danger" : ""}`;
            const body = fields
                .map((field, index) => {
                    const id = `modal-field-${index}`;
                    if (field.type === "stars")
                        return `<fieldset class="modal-field star-field"><legend>${escapeText(field.label)}</legend><div>${(field.options || []).map(([value, label]) => `<label title="${escapeText(label)}"><input type="radio" name="${escapeText(field.name)}" value="${escapeText(value)}" required aria-label="${escapeText(label)}"${String(value) === String(field.value ?? "") ? " checked" : ""} /><span aria-hidden="true">★</span></label>`).join("")}</div></fieldset>`;
                    const attrs = `id="${id}" name="${escapeText(field.name)}"${field.required ? " required" : ""}${field.placeholder ? ` placeholder="${escapeText(field.placeholder)}"` : ""}${field.min !== undefined ? ` min="${field.min}"` : ""}${field.max !== undefined ? ` max="${field.max}"` : ""}${field.pattern ? ` pattern="${escapeText(field.pattern)}"` : ""}`;
                    let control;
                    if (field.type === "textarea") control = `<textarea ${attrs} rows="3">${escapeText(field.value ?? "")}</textarea>`;
                    else if (field.type === "select")
                        control = `<select ${attrs}>${(field.options || []).map(([value, label]) => `<option value="${escapeText(value)}"${String(value) === String(field.value ?? "") ? " selected" : ""}>${escapeText(label)}</option>`).join("")}</select>`;
                    else control = `<input ${attrs} type="${field.type || "text"}" value="${escapeText(field.value ?? "")}"${field.type === "number" ? ' inputmode="decimal" step="any"' : ""} />`;
                    return `<label class="modal-field" for="${id}"><span>${escapeText(field.label)}${field.required ? "" : ' <em>(không bắt buộc)</em>'}</span>${control}${field.hint ? `<small>${escapeText(field.hint)}</small>` : ""}</label>`;
                })
                .join("");
            dialog.innerHTML = `<form method="dialog" class="modal-card" novalidate>
                    <h2 class="modal-title"></h2>
                    ${options.message ? '<p class="modal-message"></p>' : ""}
                    ${body}
                    <div class="modal-actions">
                        <button type="button" class="modal-cancel">${escapeText(options.cancelText || "Hủy")}</button>
                        <button type="submit" class="modal-ok">${escapeText(options.okText || "Xác nhận")}</button>
                    </div>
                </form>`;
            dialog.querySelector(".modal-title").textContent = title;
            if (options.message) dialog.querySelector(".modal-message").textContent = options.message;
            document.body.appendChild(dialog);
            const formElement = dialog.querySelector("form");
            let settled = false;
            const finish = (value) => {
                if (settled) return;
                settled = true;
                dialog.classList.add("is-leaving");
                setTimeout(() => {
                    dialog.close();
                    dialog.remove();
                }, 180);
                resolve(value);
            };
            dialog.querySelector(".modal-cancel").addEventListener("click", () => finish(null));
            dialog.addEventListener("cancel", (event) => {
                event.preventDefault();
                finish(null);
            });
            dialog.addEventListener("click", (event) => {
                if (event.target === dialog) finish(null);
            });
            formElement.addEventListener("submit", (event) => {
                event.preventDefault();
                if (!formElement.checkValidity()) {
                    formElement.reportValidity();
                    return;
                }
                const result = {};
                for (const field of fields) {
                    const raw = formElement.elements[field.name].value.trim();
                    result[field.name] = field.type === "number" ? (raw === "" ? null : Number(raw)) : raw;
                }
                finish(result);
            });
            dialog.showModal();
            (dialog.querySelector("input, textarea, select") || dialog.querySelector(".modal-ok")).focus();
        });
    }

    async function confirmDialog(message, options = {}) {
        if (!hasDom()) return typeof confirm === "function" ? confirm(message) : false;
        const result = await form(options.title || "Xác nhận", [], { ...options, message, okText: options.okText || "Đồng ý" });
        return result !== null;
    }

    async function promptDialog(label, options = {}) {
        if (!hasDom()) return legacyPrompt(label, options.value);
        const result = await form(options.title || label, [{ name: "value", label: options.title ? label : options.label || "Nội dung", type: options.type || (options.multiline ? "textarea" : "text"), value: options.value, required: options.required !== false, placeholder: options.placeholder }], options);
        return result ? String(result.value ?? "") : null;
    }

    return { toast, form, confirm: confirmDialog, prompt: promptDialog };
})();

// Thu nhỏ ảnh trước khi tải lên: cạnh dài tối đa 1920px, nén WebP (hoặc JPEG nếu trình duyệt không hỗ trợ).
// Ảnh nhỏ hơn 400KB, ảnh không phải JPEG/PNG/WebP hoặc khi có lỗi thì giữ nguyên file gốc.
async function shrinkImage(file, maxSide = 1920, quality = 0.84) {
    try {
        if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 400 * 1024 || typeof createImageBitmap !== "function") return file;
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close?.();
        let blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
        let extension = "webp";
        if (!blob || blob.type !== "image/webp") {
            blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
            extension = "jpg";
        }
        if (!blob || blob.size >= file.size) return file;
        const baseName = file.name.replace(/\.[^.]+$/, "") || "anh";
        return new File([blob], `${baseName}.${extension}`, { type: blob.type });
    } catch {
        return file;
    }
}

// ---------- In / lưu PDF ----------
// Dựng tài liệu A4 trong iframe ẩn rồi mở hộp thoại in của trình duyệt (chọn "Lưu dưới dạng PDF" để có file).
function printHtml(html, title = "Tài liệu") {
    if (typeof document === "undefined" || !document.body) return;
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.title = title;
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    frame.onload = () => {
        const win = frame.contentWindow;
        const done = () => setTimeout(() => frame.remove(), 500);
        win.addEventListener("afterprint", done);
        setTimeout(() => {
            win.focus();
            win.print();
        }, 150);
        setTimeout(done, 60000);
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
}
function printDocument({ kind, title, number, rows = [], sections = [], signatures = ["Bên cho thuê", "Bên thuê"] }) {
    const now = formatDateTime(new Date());
    const esc = escapeText;
    const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)} ${esc(number || "")}</title><style>
        @page { size: A4; margin: 18mm 16mm; }
        * { box-sizing: border-box; }
        body { margin: 0; font: 12.5pt/1.55 "Be Vietnam Pro", "Segoe UI", Arial, sans-serif; color: #15171a; }
        header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 12px; border-bottom: 2px solid #15171a; }
        .brand { font-size: 15pt; font-weight: 600; letter-spacing: -.01em; }
        .brand small { display: block; font-size: 9.5pt; font-weight: 400; color: #555; }
        .meta { text-align: right; font-size: 10pt; color: #555; }
        .nation { margin: 18px 0 0; text-align: center; font-size: 11pt; font-weight: 600; }
        .nation small { display: block; font-weight: 400; }
        h1 { margin: 18px 0 4px; text-align: center; font-size: 18pt; letter-spacing: .02em; text-transform: uppercase; }
        .kind { margin: 0 0 20px; text-align: center; color: #555; font-size: 10.5pt; }
        table { width: 100%; border-collapse: collapse; margin: 0 0 18px; }
        th, td { padding: 7px 10px; border: 1px solid #c9c3b6; text-align: left; vertical-align: top; }
        th { width: 34%; background: #f5f3ee; font-weight: 500; }
        h2 { margin: 18px 0 6px; font-size: 12.5pt; }
        .text { white-space: pre-wrap; margin: 0; }
        .signs { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 36px; text-align: center; break-inside: avoid; }
        .signs div { min-height: 120px; }
        .signs strong { display: block; }
        .signs small { color: #555; }
        footer { margin-top: 28px; padding-top: 8px; border-top: 1px solid #ddd; font-size: 9pt; color: #777; }
    </style></head><body>
        <header><div class="brand">Rental Cars<small>Sàn thuê xe tự lái</small></div><div class="meta">${number ? `Số: <strong>${esc(number)}</strong><br>` : ""}In lúc ${esc(now)}</div></header>
        <p class="nation">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<small>Độc lập – Tự do – Hạnh phúc</small></p>
        <h1>${esc(title)}</h1><p class="kind">${esc(kind || "")}</p>
        <table>${rows.filter(([, value]) => value !== undefined && value !== null && value !== "").map(([label, value]) => `<tr><th>${esc(label)}</th><td>${esc(value)}</td></tr>`).join("")}</table>
        ${sections.filter(([, text]) => text).map(([heading, text]) => `<h2>${esc(heading)}</h2><p class="text">${esc(text)}</p>`).join("")}
        <div class="signs">${signatures.map((who) => `<div><strong>${esc(who)}</strong><small>(Ký, ghi rõ họ tên)</small></div>`).join("")}</div>
        <footer>Tài liệu được tạo từ hệ thống Rental Cars. Đối chiếu bản gốc trên hệ thống khi cần.</footer>
    </body></html>`;
    printHtml(html, title);
}
