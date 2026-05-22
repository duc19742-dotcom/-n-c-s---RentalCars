function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "./index.html";
}

function getCurrentUser() {
    const userJson = localStorage.getItem("user");

    if (!userJson) {
        return null;
    }

    return JSON.parse(userJson);
}

function getRoleLabel(role) {
    if (role === "Admin") {
        return "Quan tri";
    }

    if (role === "Employee") {
        return "Nhan vien";
    }

    return "Khach hang";
}

function createNavLink(href, label, pathname) {
    const currentFile = pathname.split("/").pop() || "home.html";
    const targetFile = href.replace("./", "");
    const isActive = currentFile === targetFile;

    return `
        <a href="${href}" class="site-nav__link${isActive ? " site-nav__link--active" : ""}">
            ${label}
        </a>
    `;
}

function renderMenu() {
    const menu = document.getElementById("mainMenu");

    if (!menu) {
        return;
    }

    const user = getCurrentUser();
    const pathname = window.location.pathname;
    const guestLinks = [
        ["./home.html", "Trang chu"],
        ["./cars.html", "Danh sach xe"],
        ["./index.html", "Dang nhap"],
        ["./register.html", "Tao tai khoan"]
    ];
    const customerLinks = [
        ["./home.html", "Trang chu"],
        ["./cars.html", "Xe cho thue"],
        ["./account.html", "Tai khoan"],
        ["./my-bookings.html", "Chuyen cua toi"]
    ];
    const adminLinks = [
        ["./admin-dashboard.html", "Dashboard"],
        ["./admin-cars.html", "Quan ly xe"],
        ["./admin-bookings.html", "Booking"],
        ["./admin-payments.html", "Thanh toan"],
        ["./admin-contracts.html", "Hop dong"],
        ["./admin-handover.html", "Ban giao"],
        ["./admin-return.html", "Tra xe"],
        ["./admin-users.html", "Nguoi dung"],
        ["./admin-employees.html", "Nhan vien"]
    ];
    const employeeLinks = [
        ["./admin-payments.html", "Thanh toan"],
        ["./admin-contracts.html", "Hop dong"],
        ["./admin-handover.html", "Ban giao"],
        ["./admin-return.html", "Tra xe"]
    ];

    let links = guestLinks;

    if (user && user.role === "Admin") {
        links = adminLinks;
    } else if (user && user.role === "Employee") {
        links = employeeLinks;
    } else if (user) {
        links = customerLinks;
    }

    const navLinks = links.map(([href, label]) => createNavLink(href, label, pathname)).join("");
    const roleChip = user
        ? `<span class="site-nav__role">${getRoleLabel(user.role)}</span>`
        : `<span class="site-nav__role site-nav__role--guest">Khach ghe tham</span>`;
    const authAction = user
        ? `<button type="button" class="site-nav__logout" onclick="logout()">Dang xuat</button>`
        : createNavLink("./index.html", "Dang nhap", pathname);

    menu.classList.add("site-nav-host");
    menu.innerHTML = `
        <nav class="site-nav" aria-label="Dieu huong chinh">
            <a href="./home.html" class="site-nav__brand">
                <span class="site-nav__brand-mark">RC</span>
                <span class="site-nav__brand-text">
                    <strong>Rental Cars</strong>
                    <small>Thue xe ro rang, nhanh gon</small>
                </span>
            </a>

            <div class="site-nav__links">
                ${navLinks}
            </div>

            <div class="site-nav__meta">
                ${roleChip}
                ${authAction}
            </div>
        </nav>
    `;
}
