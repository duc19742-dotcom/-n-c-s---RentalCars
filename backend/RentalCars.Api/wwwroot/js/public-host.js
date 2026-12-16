// Chỉ gọi hồ sơ đã loại bỏ dữ liệu riêng; không tái sử dụng API /hosts/me cho trang công khai.
Market.run(async () => {
    const id = Number(new URLSearchParams(location.search).get("id"));
    const host = await Market.api(`/hosts/${id}/public`);
    const cars = await Market.api(`/car-search?ownerUserId=${id}&pageSize=48`);
    document.getElementById("publicHost").innerHTML =
        `<section class="market-panel"><h2>${escapeText(host.displayName)}</h2><p>Tham gia từ ${Market.date(host.createdAt)}</p><p>Hồ sơ đã được sàn duyệt. Giấy tờ và thông tin nhận tiền không công khai.</p></section><section class="market-panel"><h2>Xe đang đăng</h2>${cars.items.map((c) => `<p><a href="./car-details.html?carId=${c.id}">${escapeText(c.brand)} ${escapeText(c.model)}</a> · ${Market.money(c.pricePerDay)} / ngày thường</p>`).join("") || "Chưa có xe đang mở thuê."}</section>`;
});
