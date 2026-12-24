// Giao diện mới cho các trang có <body class="site">: thanh menu, định dạng dữ liệu xe và chuyển động khi cuộn.
// Chuyển động chỉ chạy khi có GSAP và người dùng không bật "giảm chuyển động"; thiếu thư viện thì trang vẫn hiển thị đầy đủ.

const SiteIcons = {
    logo: '<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="29" rx="4" stroke="currentColor" stroke-width="2"/><path d="M9 26 13.5 6M23 26 18.5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M16 25v-3.5M16 17.5v-3M16 10.5V8.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    seat: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="7" r="3"/><path d="M3 21v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2"/><path d="M16 4a3 3 0 0 1 0 6M21 21v-2a5 5 0 0 0-3.5-4.8"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="5" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="12" cy="19" r="2"/><path d="M5 7v10M12 7v10M19 7v5H5"/></svg>',
    fuel: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10"/><path d="M14 8h2a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V8l-3-3"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    plate: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="2.5" y="6.5" width="19" height="11" rx="2"/><path d="M6.5 12h11"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
};

const SiteFormat = {
    transmission: (value) => ({ Automatic: "Tự động", Manual: "Số sàn" })[value] || value || "",
    fuel: (value) => ({ Petrol: "Xăng", Diesel: "Dầu", Electric: "Điện", Hybrid: "Hybrid" })[value] || value || "",
    money: (value) => formatVnd(value),
    // "12 Hàng Bài, Hoàn Kiếm, Hà Nội" → "Hoàn Kiếm"
    district(location, city) {
        const parts = String(location || "").split(",").map((part) => part.trim()).filter(Boolean);
        if (parts.length >= 2) return parts[parts.length - 2];
        return city || parts[0] || "";
    },
    specs(car) {
        return [
            car.seats ? [SiteIcons.seat, `${car.seats} chỗ`] : null,
            car.transmission ? [SiteIcons.gear, SiteFormat.transmission(car.transmission)] : null,
            car.fuelType ? [SiteIcons.fuel, SiteFormat.fuel(car.fuelType)] : null,
        ].filter(Boolean);
    },
    specLine(car) {
        return SiteFormat.specs(car).map(([, text]) => text).join(" · ");
    },
};

// Liên kết ẩn đầu trang: người dùng bàn phím nhấn Tab một lần là nhảy thẳng vào nội dung.
function siteSkipLink() {
    if (document.querySelector(".skip-link")) return;
    const target = document.querySelector("main, .container, .page-shell");
    if (!target) return;
    if (!target.id) target.id = "mainContent";
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    document.body.insertAdjacentHTML("afterbegin", `<a class="skip-link" href="#${target.id}">Bỏ qua điều hướng</a>`);
}
function renderSiteMenu(menu, user, pathname) {
    siteSkipLink();
    const page = pathname.split("/").pop() || "index.html";
    const staff = user && ["Admin", "Employee"].includes(user.role);
    let links;
    let right;
    if (!user) {
        links = [["./cars.html", "Thuê xe"], ["./host.html", "Cho thuê xe của bạn"], ["./support.html", "Hỗ trợ"], ["./policies.html", "Chính sách"]];
        right = '<a class="hide-sm" href="./login.html">Đăng nhập</a><a class="btn btn-auth hide-sm" href="./register.html">Đăng ký</a>';
    } else if (staff) {
        links = [["./cars.html", "Thuê xe"], [siteStaffHome(user), user.role === "Admin" ? "Trang quản trị" : "Việc hôm nay"]];
        right = siteUserMenu(user, [[siteStaffHome(user), user.role === "Admin" ? "Trang quản trị" : "Việc hôm nay"], ["./account.html", "Tài khoản"], ["./change-password.html", "Đổi mật khẩu"]]);
    } else {
        // Nhãn mục chủ xe đổi theo việc người dùng đã là chủ xe hay chưa (xem siteHostStatus).
        const host = siteHostCached(user);
        links = [["./cars.html", "Thuê xe"], ["./trips.html", "Chuyến của tôi"], ["./host.html", host ? "Chủ xe" : "Cho thuê xe"], ["./support.html", "Hỗ trợ"]];
        right = siteUserMenu(user, [["./account.html", "Tài khoản & GPLX"], ["./trips.html", "Chuyến của tôi"], ["./favorites.html", "Xe yêu thích"], ["./host.html", host ? "Không gian chủ xe" : "Đăng ký cho thuê xe"], ["./change-password.html", "Đổi mật khẩu"]]);
    }
    let nav = links
        .map(([href, label]) => `<a href="${href}"${href.endsWith(page) ? ' class="is-active" aria-current="page"' : ""}>${label}</a>`)
        .join("");
    if (user) nav += `<a class="show-sm" href="./notifications.html">Thông báo</a><a class="show-sm" href="./account.html">Tài khoản</a><button class="show-sm sh-logout" type="button" onclick="logout()">Đăng xuất</button>`;
    menu.dataset.role = user?.role || "Guest";
    menu.innerHTML = `
        <header class="sh" id="siteHeader">
            <nav class="sh-nav wrap" aria-label="Điều hướng chính">
                <a class="brand" href="./index.html" aria-label="Rental Cars, trang chủ">${SiteIcons.logo}Rental Cars</a>
                <div class="sh-links">${nav}</div>
                <div class="sh-right">${right}
                    <button class="sh-toggle" type="button" aria-label="Mở menu" aria-expanded="false"><span></span><span></span></button>
                </div>
            </nav>
        </header>`;
    // Trang chức năng (body.app): đưa menu ra ngoài khung nội dung, thêm thanh điều hướng bên cho khu quản trị/chủ xe.
    if (document.body.classList.contains("app")) {
        if (menu.parentElement !== document.body) document.body.prepend(menu);
        menu.removeAttribute("class"); // trang cũ gắn class "links" cho ô menu
        const side = siteSideNav(user, page);
        if (side) {
            menu.insertAdjacentHTML("beforeend", side);
            document.body.classList.add("has-side");
        }
    }
    markQueryTabs();
    siteBreadcrumb(user, page);
    siteUserMenuEvents(menu);
    siteNotificationCount(menu, user);
    SiteSearch.bind(menu, user);
    siteSideBadges(menu, user);
    if (user && !staff) siteHostStatus(user).then((host) => siteApplyHostStatus(menu, host));
    const header = menu.querySelector(".sh");
    const toggle = header.querySelector(".sh-toggle");
    toggle.addEventListener("click", () => {
        const open = header.classList.toggle("is-open");
        toggle.setAttribute("aria-expanded", String(open));
        toggle.setAttribute("aria-label", open ? "Đóng menu" : "Mở menu");
        header.classList.remove("is-hidden");
        SiteMotion.lock(open);
    });
}

// Chuông thông báo và menu tài khoản (ảnh đại diện là chữ cái đầu của tên).
function siteUserMenu(user, items) {
    const name = String(user.fullName || user.email || "Tài khoản").trim();
    const initials = name.split(/\s+/).slice(-2).map((part) => part[0]).join("").toUpperCase();
    const bell = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>';
    const search = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
    return `<button class="sh-search" type="button" aria-label="Tìm nhanh (phím /)" title="Tìm nhanh  ·  phím / hoặc Ctrl+K">${search}<span class="sh-search-text">Tìm đơn, xe, trang…</span><kbd>/</kbd></button><div class="sh-notes"><a class="sh-bell" href="./notifications.html" aria-label="Thông báo" aria-haspopup="true" aria-expanded="false">${bell}<span class="sh-badge" hidden></span></a><div class="sh-menu sh-notes-panel" hidden></div></div>
        <div class="sh-user hide-sm">
            <button class="sh-avatar" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Menu tài khoản"><span>${escapeText(initials)}</span></button>
            <div class="sh-menu" hidden>
                <div class="sh-menu-head"><strong>${escapeText(name)}</strong><small>${escapeText(user.email || getRoleLabel(user.role))} · ${escapeText(getRoleLabel(user.role))}</small></div>
                ${items.map(([href, label]) => `<a href="${href}">${label}</a>`).join("")}
                <button type="button" class="sh-menu-logout" onclick="logout()">Đăng xuất</button>
            </div>
        </div>`;
}

function siteUserMenuEvents(menu) {
    const button = menu.querySelector(".sh-avatar");
    const panel = menu.querySelector(".sh-user .sh-menu");
    if (!button || !panel) return;
    const setOpen = (open) => {
        panel.hidden = !open;
        button.setAttribute("aria-expanded", String(open));
    };
    button.addEventListener("click", (event) => {
        event.stopPropagation();
        setOpen(panel.hidden);
        // Mở menu tài khoản thì đóng bảng thông báo (nút này chặn sự kiện lan ra document).
        const notes = menu.querySelector(".sh-notes-panel");
        if (notes && !notes.hidden) {
            notes.hidden = true;
            menu.querySelector(".sh-bell")?.setAttribute("aria-expanded", "false");
        }
        if (!panel.hidden) panel.querySelector("a")?.focus();
    });
    document.addEventListener("click", (event) => {
        if (!panel.hidden && !panel.contains(event.target)) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !panel.hidden) {
            setOpen(false);
            button.focus();
        }
    });
}

// Chuông thông báo: số chưa đọc + danh sách ngắn. Bấm một thông báo là đánh dấu đã đọc và mở thẳng đơn liên quan.
const SiteNotes = {
    items: [],
    api(path, options = {}) {
        return fetch(`${API_BASE_URL}${path}`, { ...options, headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
    },
    // Máy chủ gửi kèm trang cần mở; thông báo cũ chưa có thì đoán theo nội dung.
    href(item) {
        if (/^\.\/[a-z0-9-]+\.html([?#][^\s]*)?$/i.test(item.link || "")) return item.link;
        if (item.bookingId) return `./trip.html?id=${item.bookingId}`;
        const text = String(item.message || "");
        if (/GPLX|giấy phép lái/i.test(text)) return "./account.html#gplx";
        if (/tin đăng|xe của bạn đã được duyệt/i.test(text)) return "./host-cars.html";
        if (/hồ sơ chủ xe/i.test(text)) return "./host.html";
        if (/hỗ trợ|khiếu nại/i.test(text)) return "./support.html";
        if (/yêu cầu thuê|vừa được đặt/i.test(text)) return "./trips.html?mode=host";
        return "./notifications.html";
    },
    ago(value) {
        const date = new Date(/Z|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`);
        const minutes = Math.round((Date.now() - date.getTime()) / 60000);
        if (!Number.isFinite(minutes)) return "";
        if (minutes < 1) return "Vừa xong";
        if (minutes < 60) return `${minutes} phút trước`;
        if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} giờ trước`;
        if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / 1440)} ngày trước`;
        return date.toLocaleDateString("vi-VN");
    },
    markRead(id) {
        const item = SiteNotes.items.find((n) => n.id === Number(id));
        if (!item || item.isRead) return;
        item.isRead = true;
        // keepalive: trình duyệt vẫn gửi dù trang đang chuyển sang đơn.
        SiteNotes.api(`/notifications/${id}/read`, { method: "PUT", keepalive: true }).catch(() => {});
    },
    unread() {
        return SiteNotes.items.filter((n) => !n.isRead).length;
    },
};

function siteNotesBadge(menu) {
    const badge = menu.querySelector(".sh-badge");
    const bell = menu.querySelector(".sh-bell");
    if (!badge || !bell) return;
    const unread = SiteNotes.unread();
    badge.hidden = !unread;
    badge.textContent = unread > 9 ? "9+" : String(unread || "");
    bell.setAttribute("aria-label", unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo");
}

function siteNotesPanel(menu) {
    const panel = menu.querySelector(".sh-notes-panel");
    if (!panel) return;
    const items = SiteNotes.items.slice(0, 6);
    const unread = SiteNotes.unread();
    panel.innerHTML = `
        <div class="sh-notes-head"><strong>Thông báo</strong>${unread ? '<button type="button" class="sh-notes-all">Đánh dấu đã đọc hết</button>' : ""}</div>
        ${
            items.length
                ? `<ul class="sh-notes-list">${items
                      .map(
                          (n) => `<li><a href="${SiteNotes.href(n)}" data-note="${n.id}"${n.isRead ? "" : ' class="is-unread"'}>
                              <span class="sh-note-text">${escapeText(n.message)}</span>
                              <small>${n.bookingId ? `Chuyến #${n.bookingId} · ` : ""}${SiteNotes.ago(n.createdAt)}</small></a></li>`,
                      )
                      .join("")}</ul>`
                : '<p class="sh-notes-empty">Chưa có thông báo nào.</p>'
        }
        <a class="sh-notes-more" href="./notifications.html">Xem tất cả thông báo</a>`;
}

async function siteNotificationCount(menu, user) {
    const bell = menu.querySelector(".sh-bell");
    const panel = menu.querySelector(".sh-notes-panel");
    if (!bell || !user || !localStorage.getItem("token")) return;
    const setOpen = (open) => {
        if (!panel) return;
        if (open) siteNotesPanel(menu);
        panel.hidden = !open;
        bell.setAttribute("aria-expanded", String(open));
    };
    bell.addEventListener("click", (event) => {
        // Chuột giữa / Ctrl+bấm vẫn mở trang thông báo như liên kết thường.
        if (!panel || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        setOpen(panel.hidden);
        if (!panel.hidden) panel.querySelector("a, button")?.focus();
    });
    panel?.addEventListener("click", (event) => {
        const note = event.target.closest("[data-note]");
        if (note) SiteNotes.markRead(note.dataset.note);
        if (event.target.closest(".sh-notes-all")) {
            event.stopPropagation();
            SiteNotes.items.forEach((n) => (n.isRead = true));
            SiteNotes.api("/notifications/read-all", { method: "PUT" }).catch(() => {});
            siteNotesBadge(menu);
            siteNotesPanel(menu);
            panel.querySelector("a")?.focus();
            document.dispatchEvent(new CustomEvent("site:notes-read"));
        }
    });
    document.addEventListener("click", (event) => {
        if (panel && !panel.hidden && !event.target.closest(".sh-notes")) setOpen(false);
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && panel && !panel.hidden) {
            setOpen(false);
            bell.focus();
        }
    });
    try {
        const response = await SiteNotes.api("/notifications");
        if (!response.ok) return;
        SiteNotes.items = await response.json();
        siteNotesBadge(menu);
        if (panel && !panel.hidden) siteNotesPanel(menu);
    } catch {
        /* Không có số đếm cũng không ảnh hưởng trang. */
    }
}

// Tìm nhanh (phím / hoặc Ctrl+K): đơn thuê, xe và các trang chức năng theo vai trò. Dữ liệu tải một lần khi mở lần đầu.
const SiteSearch = (() => {
    let user = null;
    let dialog = null;
    let data = null;
    let results = [];
    let active = 0;
    const fold = (text) =>
        String(text || "")
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .replace(/đ/g, "d")
            .replace(/Đ/g, "D")
            .toLowerCase();
    const api = async (path) => {
        try {
            const response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
            if (!response.ok) return null;
            const text = await response.text();
            return text ? JSON.parse(text) : null;
        } catch {
            return null;
        }
    };
    const statusText = (value) => (typeof Market !== "undefined" && Market.status ? Market.status(value) : value);

    function pages() {
        const staff = ["Admin", "Employee"].includes(user.role);
        const host = siteHostCached(user);
        let list = [["./cars.html", "Thuê xe · tìm xe"]];
        if (staff) list = list.concat(siteSectionLinks(SiteSections[user.role]));
        else {
            list.push(["./trips.html", "Chuyến của tôi"]);
            list = list.concat(host ? [...siteSectionLinks(SiteSections.Host), ["./host-car.html", "Đăng xe mới"]].map(([href, label]) => [href, `Chủ xe · ${label}`]) : [["./host.html", "Đăng ký cho thuê xe"]]);
        }
        list.push(["./notifications.html", "Thông báo"], ["./account.html", staff ? "Tài khoản" : "Tài khoản & GPLX"], ["./change-password.html", "Đổi mật khẩu"], ["./support.html", "Hỗ trợ / khiếu nại"], ["./policies.html", "Chính sách & điều kiện thuê"]);
        const seen = new Set();
        return list
            .filter(([href]) => !seen.has(href) && seen.add(href))
            .map(([href, label]) => ({ kind: "page", href, title: label, sub: "Trang", text: fold(label) }));
    }

    async function load() {
        if (data) return data;
        const staff = ["Admin", "Employee"].includes(user.role);
        const host = !staff && siteHostCached(user);
        const [mine, hosted, catalog, ownCars] = await Promise.all([
            api("/rental-bookings"),
            host ? api("/rental-bookings?asHost=true") : null,
            api("/car-search?pageSize=48"),
            host ? api("/hosts/cars") : null,
        ]);
        const trips = new Map();
        for (const b of [...(mine || []), ...(hosted || [])]) trips.set(b.id, b);
        const tripItems = [...trips.values()].map((b) => {
            const car = `${b.car?.brand || ""} ${b.car?.model || ""}`.trim();
            const who = b.userId === user.id ? "Chuyến của tôi" : b.customer?.fullName || "";
            return {
                kind: "trip",
                id: b.id,
                href: `./trip.html?id=${b.id}`,
                title: `#${b.id} · ${car}`,
                sub: `${who} · ${formatDateTime(b.startDate)} · ${statusText(b.status)}`,
                live: !["Completed", "Cancelled", "Expired"].includes(b.status),
                text: fold([b.id, car, b.car?.licensePlate, b.customer?.fullName, b.customer?.phoneNumber, statusText(b.status), b.car?.city].join(" ")),
            };
        });
        const carItems = new Map();
        for (const car of catalog?.items || [])
            carItems.set(car.id, { kind: "car", href: `./car-details.html?carId=${car.id}`, title: `${car.brand} ${car.model}${car.year ? ` · ${car.year}` : ""}`, sub: [car.area || car.city, formatVnd(car.pricePerDay) + "/ngày"].filter(Boolean).join(" · "), text: fold([car.brand, car.model, car.area, car.city, car.year].join(" ")) });
        for (const car of ownCars || [])
            carItems.set(car.id, { kind: "car", href: `./host-car.html?id=${car.id}`, title: `${car.brand} ${car.model} · xe của bạn`, sub: [car.licensePlate, statusText(car.listingStatus)].filter(Boolean).join(" · "), text: fold([car.brand, car.model, car.licensePlate, car.city, "xe cua toi"].join(" ")) });
        data = { trips: tripItems.sort((a, b) => b.id - a.id), cars: [...carItems.values()], pages: pages() };
        return data;
    }

    function search(query) {
        const q = fold(query).trim().replace(/^#/, "");
        if (!data) return [];
        if (!q)
            return [
                ...data.trips.filter((t) => t.live).slice(0, 5).map((item) => ({ ...item, group: "Đơn đang chạy" })),
                ...data.pages.slice(0, 6).map((item) => ({ ...item, group: "Đi tới" })),
            ];
        const words = q.split(/\s+/);
        const score = (item) => {
            if (item.kind === "trip" && String(item.id) === q) return 100;
            if (!words.every((word) => item.text.includes(word))) return 0;
            return item.text.startsWith(words[0]) || fold(item.title).startsWith(words[0]) ? 20 : 10;
        };
        const pick = (items, group, limit) =>
            items
                .map((item) => ({ ...item, group, rank: score(item) }))
                .filter((item) => item.rank)
                .sort((a, b) => b.rank - a.rank)
                .slice(0, limit);
        return [...pick(data.trips, "Đơn thuê", 8), ...pick(data.cars, "Xe", 5), ...pick(data.pages, "Trang", 5)];
    }

    function render(query) {
        results = search(query);
        active = 0;
        const list = dialog.querySelector(".qs-list");
        if (!data) {
            list.innerHTML = '<p class="qs-empty">Đang tải…</p>';
            return;
        }
        if (!results.length) {
            list.innerHTML = `<p class="qs-empty">Không tìm thấy "${escapeText(query)}". Thử mã đơn (vd. 11), tên xe, biển số hoặc tên khách.</p>`;
            return;
        }
        let group = "";
        list.innerHTML = results
            .map((item, index) => {
                const head = item.group !== group ? `<p class="qs-group">${escapeText((group = item.group))}</p>` : "";
                return `${head}<a class="qs-item" id="qs-${index}" role="option" href="${item.href}" data-index="${index}"${index === 0 ? ' aria-selected="true"' : ""}><span class="qs-kind qs-kind--${item.kind}" aria-hidden="true"></span><span class="qs-text"><strong>${escapeText(item.title)}</strong><small>${escapeText(item.sub)}</small></span></a>`;
            })
            .join("");
        dialog.querySelector(".qs-input").setAttribute("aria-activedescendant", "qs-0");
    }

    function move(step) {
        if (!results.length) return;
        active = (active + step + results.length) % results.length;
        dialog.querySelectorAll(".qs-item").forEach((item) => item.removeAttribute("aria-selected"));
        const current = dialog.querySelector(`#qs-${active}`);
        current?.setAttribute("aria-selected", "true");
        current?.scrollIntoView({ block: "nearest" });
        dialog.querySelector(".qs-input").setAttribute("aria-activedescendant", `qs-${active}`);
    }

    // Đóng hộp trước rồi mới chuyển trang: hiệu ứng chuyển trang (View Transitions) lỗi nếu hộp thoại còn trên lớp trên cùng.
    function go(href) {
        dialog.close();
        setTimeout(() => (window.location.href = href), 0);
    }

    function build() {
        dialog = document.createElement("dialog");
        dialog.className = "qs";
        dialog.setAttribute("aria-label", "Tìm nhanh");
        dialog.innerHTML = `<div class="qs-box">
            <div class="qs-bar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
                <input class="qs-input" type="search" placeholder="Mã đơn, tên xe, biển số, tên khách, trang…" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="qsList" aria-autocomplete="list">
                <button type="button" class="qs-close" aria-label="Đóng">Esc</button></div>
            <div class="qs-list" id="qsList" role="listbox" aria-label="Kết quả"></div>
            <p class="qs-foot"><span><kbd>↑</kbd><kbd>↓</kbd> chọn</span><span><kbd>Enter</kbd> mở</span><span><kbd>Esc</kbd> đóng</span></p>
        </div>`;
        document.body.appendChild(dialog);
        const input = dialog.querySelector(".qs-input");
        input.addEventListener("input", () => render(input.value));
        input.addEventListener("keydown", (event) => {
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                move(event.key === "ArrowDown" ? 1 : -1);
            } else if (event.key === "Enter" && results[active]) {
                event.preventDefault();
                go(results[active].href);
            }
        });
        dialog.querySelector(".qs-close").addEventListener("click", () => dialog.close());
        // Bấm ra ngoài khung thì đóng.
        dialog.addEventListener("click", (event) => {
            const item = event.target.closest(".qs-item");
            if (item && !event.ctrlKey && !event.metaKey && !event.shiftKey && event.button === 0) {
                event.preventDefault();
                go(item.getAttribute("href"));
            } else if (event.target === dialog) dialog.close();
        });
    }

    async function open() {
        if (!user) return;
        if (!dialog) build();
        if (!dialog.open) dialog.showModal();
        const input = dialog.querySelector(".qs-input");
        input.select();
        input.focus();
        render(input.value);
        await load();
        render(input.value);
    }

    function bind(menu, current) {
        user = current;
        const button = menu.querySelector(".sh-search");
        if (!button || !user) return;
        button.addEventListener("click", open);
        if (bind.done) return;
        bind.done = true;
        document.addEventListener("keydown", (event) => {
            const typing = event.target.closest?.("input, textarea, select, [contenteditable]");
            if ((event.key === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey && !event.altKey)) {
                if (document.querySelector("dialog[open]:not(.qs)")) return;
                event.preventDefault();
                open();
            }
        });
    }
    return { bind, open, fold, search };
})();

// Dòng đường dẫn "Quản trị › Duyệt › GPLX" và hàng tab của khu (nếu khu có nhiều trang) trên các trang có thanh bên.
function siteBreadcrumb(user, page) {
    const side = document.querySelector(".side");
    const content = document.querySelector(".container, .page-shell");
    if (!side || !content) return;
    const found = siteCurrentSection(user, page);
    let crumbs = content.querySelector(".crumbs");
    if (!crumbs) {
        const first = side.querySelector("nav a");
        const title = side.querySelector(".side-title")?.textContent || "";
        const h1 = document.querySelector("h1");
        const heading = h1?.dataset.crumb || h1?.textContent?.trim() || "";
        const parts = [`<a href="${first?.getAttribute("href") || "./index.html"}">${escapeText(title)}</a>`];
        if (found) {
            // own: đang ở trang chính của mục / tab. Trang con (chi tiết chuyến, sửa xe…) thêm tiêu đề trang ở cuối.
            const leaf = found.own ? found.tab?.label || "" : heading;
            if (leaf) parts.push(`<a href="${siteItemHref(found.item)}">${escapeText(found.item.label)}</a>`, `<span aria-current="page">${escapeText(leaf)}</span>`);
            else parts.push(`<span aria-current="page">${escapeText(found.item.label)}</span>`);
        } else parts.push(`<span aria-current="page">${escapeText(heading)}</span>`);
        content.insertAdjacentHTML("afterbegin", `<nav class="crumbs" aria-label="Đường dẫn">${parts.join('<span aria-hidden="true">›</span>')}</nav>`);
        crumbs = content.querySelector(".crumbs");
    }
    siteSectionTabs(found, page, crumbs);
}

// Hàng tab dạng "?mode=…" (ví dụ trang chuyến đi): đánh dấu tab đang xem; không có tham số thì tab đầu tiên.
function markQueryTabs() {
    document.querySelectorAll(".market-actions").forEach((row) => {
        const tabs = [...row.querySelectorAll('a[href^="?"]')];
        if (!tabs.length) return;
        const current = tabs.find((tab) => tab.getAttribute("href") === window.location.search) || (window.location.search ? null : tabs[0]);
        if (current) current.setAttribute("aria-current", "page");
    });
}

// Menu bên theo vai trò, khoảng 5–7 khu (như thanh điều hướng của Airbnb / Turo). Khu có nhiều trang thì các trang
// hiện thành hàng tab ngay dưới đường dẫn, nên menu chỉ có 2 tầng: khu → tab.
//   { label, href }                    khu một trang
//   { label, tabs: [{ href, label }] }  khu nhiều trang; link của khu là tab đầu tiên
//   badge: khóa đếm việc chờ (xem siteSideBadges), "a+b" là tổng hai khóa
//   pages: các trang con thuộc khu / tab (sáng mục nhưng không có tab riêng)
const SiteSections = {
    Admin: [
        { label: "Hôm nay", href: "./admin-dashboard.html", pages: ["staff-today.html"] },
        {
            label: "Đơn thuê",
            pages: ["trip.html", "tracking.html"],
            tabs: [
                { href: "./trips.html", label: "Tất cả đơn" },
                { href: "./admin-contracts.html", label: "Hợp đồng" },
            ],
        },
        {
            label: "Tiền",
            badge: "reconcile",
            tabs: [
                { href: "./admin-reconcile.html", label: "Tiền vào", badge: "reconcile" },
                { href: "./host-payouts.html", label: "Chi cho chủ xe", pages: ["host-reports.html"] },
            ],
        },
        {
            label: "Duyệt",
            badge: "license+risk",
            tabs: [
                { href: "./admin-driver-license.html", label: "GPLX", badge: "license" },
                { href: "./admin-marketplace.html", label: "Chủ xe & xe" },
                { href: "./risk-alerts.html", label: "Rủi ro", badge: "risk" },
            ],
        },
        { label: "Hỗ trợ", href: "./support.html", badge: "support" },
        {
            label: "Danh mục",
            tabs: [
                { href: "./admin-cars.html", label: "Xe" },
                { href: "./admin-users.html", label: "Khách hàng" },
                { href: "./admin-employees.html", label: "Nhân viên" },
            ],
        },
        { label: "Bản đồ xe", href: "./fleet-map.html" },
    ],
    Employee: [
        { label: "Hôm nay", href: "./staff-today.html" },
        {
            label: "Đơn thuê",
            pages: ["trip.html", "tracking.html"],
            tabs: [
                { href: "./trips.html", label: "Tất cả đơn" },
                { href: "./admin-contracts.html", label: "Hợp đồng" },
            ],
        },
        { label: "Tiền vào", href: "./admin-reconcile.html", badge: "reconcile" },
        {
            label: "Duyệt",
            badge: "license+risk",
            tabs: [
                { href: "./admin-driver-license.html", label: "GPLX", badge: "license" },
                { href: "./risk-alerts.html", label: "Rủi ro", badge: "risk" },
            ],
        },
        { label: "Hỗ trợ", href: "./support.html", badge: "support" },
        { label: "Bản đồ xe", href: "./fleet-map.html" },
    ],
    Host: [
        { label: "Hôm nay", href: "./host.html" },
        { label: "Đơn thuê", href: "./trips.html?mode=host", badge: "hostPending" },
        { label: "Lịch", href: "./host-calendar.html" },
        {
            label: "Xe của tôi",
            tabs: [
                { href: "./host-cars.html", label: "Danh sách xe", pages: ["host-car.html"] },
                { href: "./host-promotions.html", label: "Ưu đãi" },
                { href: "./fleet-map.html", label: "Bản đồ & vùng" },
            ],
        },
        { label: "Thu nhập", href: "./host-payouts.html", pages: ["host-reports.html"] },
    ],
};
function siteStaffHome(user) {
    return user?.role === "Admin" ? "./admin-dashboard.html" : "./staff-today.html";
}
function siteSections(user) {
    if (!user) return null;
    return ["Admin", "Employee"].includes(user.role) ? SiteSections[user.role] : SiteSections.Host;
}
function siteItemHref(item) {
    return item.href || item.tabs[0].href;
}
// "./trips.html?mode=host" chỉ khớp trang trips.html có ?mode=host; link không có tham số khớp mọi tham số.
function siteHrefMatches(href, page, mode) {
    const [file, query] = href.slice(2).split("?");
    if (file !== page) return false;
    return query ? query === `mode=${mode}` : true;
}
// Khu (và tab) chứa trang đang xem: { item, tab, own } hoặc null. own = trang chính của mục / tab, không phải trang con.
function siteCurrentSection(user, page, mode = new URLSearchParams(window.location.search).get("mode")) {
    for (const item of siteSections(user) || []) {
        if (item.href && siteHrefMatches(item.href, page, mode)) return { item, tab: null, own: true };
        for (const tab of item.tabs || []) {
            if (siteHrefMatches(tab.href, page, mode)) return { item, tab, own: true };
            if ((tab.pages || []).includes(page)) return { item, tab, own: false };
        }
        if ((item.pages || []).includes(page)) return { item, tab: null, own: false };
    }
    return null;
}
// Mọi trang của menu theo vai trò, dạng [href, nhãn] (dùng cho tìm nhanh).
function siteSectionLinks(items) {
    return items.flatMap((item) =>
        item.tabs
            ? item.tabs.map((tab) => [tab.href, `${item.label} · ${tab.label}`])
            : [[item.href, item.label]],
    );
}
function siteNavLink(href, label, { active = false, own = true, badge = "" } = {}) {
    const current = active ? ` class="is-active" aria-current="${own ? "page" : "true"}"` : "";
    return `<a href="${href}" data-label="${escapeText(label)}"${current}>${label}${badge ? `<span class="side-badge" data-side-badge="${badge}" hidden></span>` : ""}</a>`;
}

function siteSideNav(user, page) {
    if (!user) return "";
    const staff = ["Admin", "Employee"].includes(user.role);
    const found = siteCurrentSection(user, page);
    // Nhân viên: giữ thanh bên ở mọi trang admin-* và trang xe; khách: chỉ ở các trang thuộc khu chủ xe.
    if (!found && !(staff && (page.startsWith("admin-") || page === "car-details.html"))) return "";
    const title = staff ? (user.role === "Admin" ? "Quản trị" : "Nhân viên") : "Chủ xe";
    const items = siteSections(user)
        .map((item) => siteNavLink(siteItemHref(item), item.label, { active: found?.item === item, own: !!found?.own && !found.tab, badge: item.badge }))
        .join("");
    return `<aside class="side"><p class="side-title">${title}</p><nav aria-label="Điều hướng ${title.toLowerCase()}">${items}</nav></aside>`;
}

// Hàng tab của khu (ví dụ Duyệt: GPLX · Chủ xe & xe · Rủi ro), đặt ngay dưới đường dẫn.
function siteSectionTabs(found, page, after) {
    if (!found?.tab || !after || document.querySelector(".sec-tabs")) return;
    const html = `<nav class="sec-tabs" aria-label="${escapeText(found.item.label)}">${found.item.tabs
        .map((tab) => siteNavLink(tab.href, tab.label, { active: tab === found.tab, own: found.own, badge: tab.badge }))
        .join("")}</nav>`;
    after.insertAdjacentHTML("afterend", html);
}

// Badge đếm việc chờ trên thanh bên và hàng tab: chỉ gọi API cho những badge đang hiện trên trang.
async function siteSideBadges(menu, user) {
    const slots = [...document.querySelectorAll("[data-side-badge]")];
    if (!user || !slots.length || typeof fetch !== "function") return;
    const api = async (path) => {
        const response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
        if (!response.ok) return null;
        const text = await response.text();
        return text ? JSON.parse(text) : null;
    };
    const keys = (slot) => slot.dataset.sideBadge.split("+");
    const wanted = new Set(slots.flatMap(keys));
    const counts = {};
    const jobs = [];
    if (wanted.has("reconcile"))
        jobs.push(api("/rental-bookings").then((list) => (counts.reconcile = (list || []).flatMap((b) => b.transactions || []).filter((t) => ["PendingConfirmation", "PendingRefund"].includes(t.status)).length)));
    if (wanted.has("hostPending"))
        jobs.push(api("/rental-bookings?asHost=true").then((list) => (counts.hostPending = (list || []).filter((b) => b.status === "Pending").length)));
    if (wanted.has("license")) jobs.push(api("/driver-license/pending").then((list) => (counts.license = (list || []).length)));
    if (wanted.has("risk")) jobs.push(api("/risk-alerts?status=Open").then((result) => (counts.risk = (result?.items || result || []).filter?.((a) => a.status === "Open").length || 0)));
    if (wanted.has("support")) jobs.push(api("/support-tickets").then((list) => (counts.support = (list || []).filter((t) => t.status === "Open" && !t.staffReply).length)));
    await Promise.allSettled(jobs);
    for (const slot of slots) {
        const count = keys(slot).reduce((total, key) => total + (counts[key] || 0), 0);
        slot.hidden = !count;
        slot.textContent = count > 99 ? "99+" : count || "";
        if (count) slot.parentElement.setAttribute("aria-label", `${slot.parentElement.dataset.label || ""} (${count} việc chờ)`);
    }
}

// Khách có phải chủ xe không: hỏi /hosts/me một lần mỗi phiên rồi nhớ trong sessionStorage.
function siteHostCached(user) {
    try {
        return JSON.parse(sessionStorage.getItem(`rc.host.${user.id}`) || "null");
    } catch {
        return null;
    }
}
async function siteHostStatus(user) {
    const cached = siteHostCached(user);
    if (cached !== null) return cached;
    try {
        const response = await fetch(`${API_BASE_URL}/hosts/me`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
        const text = response.ok ? await response.text() : "";
        const host = !!(text && JSON.parse(text)?.displayName);
        sessionStorage.setItem(`rc.host.${user.id}`, JSON.stringify(host));
        return host;
    } catch {
        return false;
    }
}
function siteApplyHostStatus(menu, host) {
    menu.querySelectorAll('.sh-links a[href="./host.html"]').forEach((link) => (link.textContent = host ? "Chủ xe" : "Cho thuê xe"));
    menu.querySelectorAll('.sh-menu a[href="./host.html"]').forEach((link) => (link.textContent = host ? "Không gian chủ xe" : "Đăng ký cho thuê xe"));
    document.dispatchEvent(new CustomEvent("site:host-status", { detail: { host } }));
}

const SiteMotion = (() => {
    const root = document.documentElement;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let lenis = null;
    let enabled = false;
    let fontsDone = false;

    function disable() {
        root.classList.remove("motion");
        root.classList.add("no-motion");
    }

    function lock(on) {
        if (lenis) on ? lenis.stop() : lenis.start();
        document.body.style.overflow = on ? "hidden" : "";
    }

    // Thanh menu: trong suốt trên ảnh bìa, nền sáng khi cuộn qua; ẩn khi cuộn xuống, hiện khi cuộn lên.
    function header() {
        const bar = document.getElementById("siteHeader");
        if (!bar) return;
        const hero = document.querySelector(".hero");
        let last = window.scrollY;
        let ticking = false;
        const update = () => {
            ticking = false;
            const y = window.scrollY;
            const solidAt = hero ? hero.offsetHeight - bar.offsetHeight - 10 : 0;
            bar.classList.toggle("is-solid", !hero || y > solidAt);
            if (!bar.classList.contains("is-open")) {
                if (y > 240 && y > last + 4) bar.classList.add("is-hidden");
                else if (y < last - 4 || y < 120) bar.classList.remove("is-hidden");
            }
            last = y;
        };
        window.addEventListener("scroll", () => {
            if (!ticking) {
                ticking = true;
                requestAnimationFrame(update);
            }
        }, { passive: true });
        update();
    }

    function heroVideo() {
        const video = document.querySelector(".hero video");
        const button = document.querySelector(".video-toggle");
        if (!video) return;
        if (reduce) video.pause();
        if (!button) return;
        const icons = {
            pause: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12"/><rect x="9.5" y="2" width="3.5" height="12"/></svg>',
            play: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2l10 6-10 6z"/></svg>',
        };
        const sync = () => {
            button.innerHTML = video.paused ? icons.play : icons.pause;
            button.setAttribute("aria-label", video.paused ? "Phát video nền" : "Tạm dừng video nền");
        };
        button.addEventListener("click", () => (video.paused ? video.play() : video.pause()));
        video.addEventListener("play", sync);
        video.addEventListener("pause", sync);
        sync();
    }

    // Chuyển trang: ảnh xe "bay" từ danh sách sang trang chi tiết (trình duyệt hỗ trợ View Transitions).
    function carLinks() {
        document.addEventListener("click", (event) => {
            const link = event.target.closest(".car[data-car-id] a.car-link");
            if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
            document.querySelectorAll(".car img").forEach((img) => (img.style.viewTransitionName = ""));
            const img = link.querySelector(".car-media img");
            if (!img) return;
            img.style.viewTransitionName = "car-photo";
            try {
                sessionStorage.setItem("vt-car", JSON.stringify({ id: link.closest(".car").dataset.carId, src: img.currentSrc || img.src, alt: img.alt }));
            } catch {
                /* Bộ nhớ phiên bị chặn: vẫn chuyển trang bình thường. */
            }
        });
        window.addEventListener("pageshow", () =>
            document.querySelectorAll(".car img").forEach((img) => (img.style.viewTransitionName = "")),
        );
    }

    // Tách tiêu đề thành từng dòng theo vị trí thực tế để cho từng dòng trượt lên.
    function splitLines(element) {
        const original = element.innerHTML;
        element.innerHTML = original
            .split(/<br\s*\/?>/i)
            .map((segment) => segment.trim().split(/\s+/).map((word) => `<span class="w">${word}</span>`).join(" "))
            .join("<br>");
        const lines = [];
        let top = null;
        element.querySelectorAll(".w").forEach((word) => {
            if (word.offsetTop !== top) {
                lines.push([]);
                top = word.offsetTop;
            }
            lines[lines.length - 1].push(word.innerHTML);
        });
        element.innerHTML = lines.map((line) => `<span class="split-line"><span>${line.join(" ")}</span></span>`).join("");
        element.style.visibility = "visible";
        return { inner: element.querySelectorAll(".split-line > span"), restore: () => (element.innerHTML = original) };
    }

    function headings(scope = document) {
        scope.querySelectorAll("[data-split]:not([data-split-done])").forEach((element) => {
            element.dataset.splitDone = "1";
            const { inner, restore } = splitLines(element);
            const immediate = element.closest(".hero");
            gsap.from(inner, {
                yPercent: 112,
                duration: 1.15,
                ease: "power4.out",
                stagger: 0.11,
                delay: immediate ? 0.25 : 0,
                scrollTrigger: immediate ? undefined : { trigger: element, start: "top 86%", once: true },
                onComplete: restore,
            });
        });
    }

    function reveals(scope = document) {
        const items = [...scope.querySelectorAll("[data-reveal]:not([data-reveal-bound])")];
        if (!items.length) return;
        items.forEach((item) => (item.dataset.revealBound = "1"));
        ScrollTrigger.batch(items, {
            start: "top 90%",
            once: true,
            onEnter: (batch) =>
                gsap.to(batch, { opacity: 1, y: 0, duration: 1, ease: "power3.out", stagger: 0.12, overwrite: true }),
        });
    }

    function heroScroll() {
        const hero = document.querySelector(".hero");
        if (!hero) return;
        const trigger = { trigger: hero, start: "top top", end: "bottom top", scrub: true };
        gsap.to(".hero-media", { scale: 1.14, yPercent: 12, ease: "none", scrollTrigger: trigger });
        gsap.to(".hero-copy", { yPercent: -40, opacity: 0, ease: "none", scrollTrigger: { ...trigger, end: "70% top" } });
    }

    function parallax() {
        document.querySelectorAll("[data-parallax]").forEach((image) => {
            const box = image.closest("[data-parallax-box]") || image.parentElement;
            gsap.fromTo(image, { yPercent: -6 }, { yPercent: 6, ease: "none", scrollTrigger: { trigger: box, start: "top bottom", end: "bottom top", scrub: true } });
        });
    }

    // Phần GPS: vẽ lộ trình khi cuộn tới, đếm quãng đường, báo ra khỏi vùng và mất tín hiệu.
    function gps(animate) {
        const section = document.querySelector("[data-gps]");
        if (!section) return;
        const card = section.querySelector(".trip-card");
        const path = card.querySelector(".route");
        const dot = card.querySelector(".dot");
        const ring = card.querySelector(".dot-ring");
        const zone = card.querySelector(".zone");
        const live = card.querySelector("[data-live]");
        const km = card.querySelector("[data-km]");
        const time = card.querySelector("[data-time]");
        const zoneText = card.querySelector("[data-zone]");
        const ticks = section.querySelectorAll(".ticks li");
        const total = Number(card.dataset.km || 32.9);
        const minutes = Number(card.dataset.minutes || 61);
        const length = path.getTotalLength();
        const cx = Number(zone.getAttribute("cx"));
        const cy = Number(zone.getAttribute("cy"));
        const r = Number(zone.getAttribute("r"));
        let outAt = 1;
        for (let i = 0; i <= 200; i++) {
            const point = path.getPointAtLength((length * i) / 200);
            if (Math.hypot(point.x - cx, point.y - cy) > r) {
                outAt = i / 200;
                break;
            }
        }
        const lostAt = 0.97;
        const steps = [0.02, 0.3, outAt, lostAt];
        path.style.strokeDasharray = String(length);
        const render = (p) => {
            path.style.strokeDashoffset = String(length * (1 - p));
            const point = path.getPointAtLength(length * p);
            for (const c of [dot, ring]) {
                c.setAttribute("cx", point.x);
                c.setAttribute("cy", point.y);
            }
            km.textContent = (total * p).toFixed(1).replace(".", ",");
            const m = Math.round(minutes * p);
            time.textContent = `${Math.floor(m / 60)} giờ ${String(m % 60).padStart(2, "0")}`;
            const out = p >= outAt;
            card.classList.toggle("is-out", out);
            zoneText.textContent = out ? "Ra khỏi vùng" : "Trong vùng";
            live.textContent = p >= lostAt ? "Mất tín hiệu" : "Đang di chuyển";
            live.classList.toggle("is-lost", p >= lostAt);
            ticks.forEach((tick, index) => tick.classList.toggle("is-on", p >= steps[index]));
        };
        if (!animate) {
            render(Math.max(0.2, outAt - 0.1));
            return;
        }
        render(0);
        const state = { p: 0 };
        gsap.to(state, {
            p: 1,
            duration: 7,
            ease: "sine.inOut",
            onUpdate: () => render(state.p),
            scrollTrigger: { trigger: card, start: "top 75%", once: true },
        });
    }

    function start() {
        header();
        heroVideo();
        carLinks();
        const hasLibraries = typeof gsap !== "undefined" && typeof ScrollTrigger !== "undefined";
        if (reduce || !hasLibraries) {
            disable();
            document.querySelectorAll("[data-split]").forEach((element) => (element.style.visibility = "visible"));
            gps(false);
            return;
        }
        enabled = true;
        root.classList.add("motion");
        gsap.registerPlugin(ScrollTrigger);
        if (typeof Lenis !== "undefined") {
            lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
            lenis.on("scroll", ScrollTrigger.update);
            gsap.ticker.add((time) => lenis.raf(time * 1000));
            gsap.ticker.lagSmoothing(0);
            document.addEventListener("click", (event) => {
                const link = event.target.closest('a[href^="#"]');
                const target = link && link.getAttribute("href").length > 1 && document.querySelector(link.getAttribute("href"));
                if (!target) return;
                event.preventDefault();
                lenis.scrollTo(target, { offset: -90 });
            });
        }
        heroScroll();
        parallax();
        gps(true);
        reveals();
        const fontsReady = document.fonts?.ready || Promise.resolve();
        Promise.race([fontsReady, new Promise((resolve) => setTimeout(resolve, 1500))]).then(() => {
            fontsDone = true;
            headings();
            ScrollTrigger.refresh();
        });
        window.addEventListener("load", () => ScrollTrigger.refresh());
    }

    // Gọi sau khi trang chèn thêm nội dung (danh sách xe tải từ API).
    function refresh(scope) {
        if (!enabled) {
            scope.querySelectorAll("[data-split]").forEach((element) => (element.style.visibility = "visible"));
            return;
        }
        if (fontsDone) headings(scope);
        reveals(scope);
        ScrollTrigger.refresh();
    }

    return { start, refresh, lock };
})();
