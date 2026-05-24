function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "./index.html";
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

function createNavLink(href, label, pathname) {
    const isActive = pathname.endsWith(href.replace("./", ""));
    return `<a class="site-nav__link ${isActive ? "is-active" : ""}" href="${href}">${label}</a>`;
}

function renderMenu() {
    const menu = document.getElementById("mainMenu");
    if (!menu) return;

    const user = getCurrentUser();
    const pathname = window.location.pathname;
    const guestLinks = [
        ["./home.html", "Trang chủ"],
        ["./cars.html", "Danh sách xe"],
        ["./index.html", "Đăng nhập"],
        ["./register.html", "Đăng ký"]
    ];
    const customerLinks = [
        ["./home.html", "Trang chủ"],
        ["./cars.html", "Xe cho thuê"],
        ["./account.html", "Tài khoản"],
        ["./my-bookings.html", "Chuyến của tôi"]
    ];
    const adminLinks = [
        ["./admin-dashboard.html", "Tổng quan"],
        ["./admin-cars.html", "Quản lý xe"],
        ["./admin-bookings.html", "Booking"],
        ["./admin-payments.html", "Thanh toán"],
        ["./admin-contracts.html", "Hợp đồng"],
        ["./admin-handover.html", "Bàn giao"],
        ["./admin-return.html", "Trả xe"],
        ["./admin-users.html", "Khách hàng"],
        ["./admin-employees.html", "Nhân viên"],
        ["./admin-driver-license.html", "Duyệt GPLX"]
    ];
    const employeeLinks = [
        ["./admin-payments.html", "Thanh toán"],
        ["./admin-contracts.html", "Hợp đồng"],
        ["./admin-handover.html", "Bàn giao"],
        ["./admin-return.html", "Trả xe"],
        ["./admin-driver-license.html", "Duyệt GPLX"]
    ];

    let links = guestLinks;
    if (user?.role === "Admin") links = adminLinks;
    else if (user?.role === "Employee") links = employeeLinks;
    else if (user) links = customerLinks;

    const navLinks = links.map(([href, label]) => createNavLink(href, label, pathname)).join("");
    const roleChip = user ? `<span class="site-nav__role">${getRoleLabel(user.role)}</span>` : "";
    const authAction = user
        ? '<button class="site-nav__logout" type="button" onclick="logout()">Đăng xuất</button>'
        : "";

    menu.dataset.role = user?.role || "Guest";
    menu.innerHTML = `
        <nav class="site-nav" aria-label="Điều hướng chính">
            <a href="./home.html" class="site-nav__brand" aria-label="Rental Cars - Trang chủ">
                <span class="site-nav__logo">RC</span>
                <span class="site-nav__identity">
                    <strong>Rental Cars</strong>
                    <small>Thuê xe rõ ràng, an tâm</small>
                </span>
            </a>
            <div class="site-nav__links">${navLinks}</div>
            <div class="site-nav__meta">${roleChip}${authAction}</div>
        </nav>`;
}
