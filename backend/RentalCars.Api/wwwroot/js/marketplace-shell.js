// Footer dùng danh tính thật từ cấu hình. Không hiển thị số hotline hay logo chứng nhận giả.
(async function () {
    const isSite = document.body.classList.contains("site");
    let settings = null;
    try {
        settings = await Market.api("/public-settings", { soft: true });
    } catch {
        /* Trang vẫn sử dụng được khi không tải được footer. */
    }
    const business = settings?.business || {};
    const footer = document.createElement("footer");
    if (isSite) {
        const legal = [business.legalName, business.address, business.phone, business.supportHours].filter(Boolean).map(escapeText).join(" · ");
        const credits = document.body.dataset.credits;
        footer.className = "site-footer";
        footer.innerHTML = `
            <div class="wrap">
                <div class="footer-grid">
                    <div class="footer-brand">
                        <a class="brand" href="./index.html">${typeof SiteIcons !== "undefined" ? SiteIcons.logo : ""}${escapeText(business.name || "Rental Cars")}</a>
                        <p>Sàn thuê xe tự lái kết nối khách thuê với chủ xe địa phương.</p>
                        ${legal ? `<p class="legal">${legal}</p>` : ""}
                    </div>
                    <div><h4>Thuê xe</h4><ul><li><a href="./cars.html">Tất cả xe</a></li><li><a href="./cars.html?seats=7">Xe 7 chỗ</a></li><li><a href="./trips.html">Chuyến của tôi</a></li><li><a href="./favorites.html">Xe yêu thích</a></li></ul></div>
                    <div><h4>Chủ xe</h4><ul><li><a href="./host.html">Đăng ký làm chủ xe</a></li><li><a href="./host-calendar.html">Lịch và giá</a></li><li><a href="./fleet-map.html">Bản đồ xe</a></li></ul></div>
                    <div><h4>Hỗ trợ</h4><ul><li><a href="./policies.html">Chính sách thuê xe</a></li><li><a href="./support.html">Hỗ trợ / khiếu nại</a></li><li><a href="./credits.html">Nguồn ảnh</a></li></ul></div>
                </div>
                <div class="footer-bottom">
                    <span>© ${new Date().getFullYear()} ${escapeText(business.name || "Rental Cars")}.</span>
                    ${credits ? `<span>${escapeText(credits)}</span>` : ""}
                </div>
            </div>`;
        document.body.append(footer);
        return;
    }
    if (!settings) return;
    footer.className = "market-footer";
    footer.innerHTML = `<strong>${escapeText(business.name)}</strong><p>${escapeText(business.legalName || "Thông tin đơn vị vận hành đang được cập nhật")}</p>
        <p>${escapeText(business.address)} ${escapeText(business.phone)} ${escapeText(business.supportHours)}</p>
        <nav><a href="./policies.html">Điều kiện thuê & bảo mật</a><a href="./support.html">Hỗ trợ / khiếu nại</a><a href="./host.html">Trở thành chủ xe</a></nav>
`;
    (document.querySelector(".container") || document.body).append(footer);
})();
