// Hồ sơ công khai: tên, số liệu tổng hợp và xe đang cho thuê; không có số điện thoại hay giấy tờ.
(async () => {
    const id = Number(new URLSearchParams(location.search).get("id"));
    const profile = document.getElementById("publicHost");
    const grid = document.getElementById("hostCars");
    grid.innerHTML = CarUI.skeleton(3);
    try {
        const [host, cars] = await Promise.all([Market.api(`/hosts/${id}/public`, { soft: true }), Market.api(`/car-search?ownerUserId=${id}&pageSize=48`, { soft: true })]);
        document.title = `${host.displayName} — Rental Cars`;
        document.querySelector("h1").textContent = host.displayName;
        profile.innerHTML = CarUI.hostCard(host);
        document.getElementById("hostCarsTitle").hidden = !cars.items.length;
        grid.innerHTML = cars.items.map((car) => CarUI.card(car)).join("") || "<p>Chủ xe chưa có xe nào đang mở thuê.</p>";
        Favorites.load();
        SiteMotion.refresh(grid);
    } catch {
        profile.innerHTML = '<div class="empty"><h2 class="h3">Không tìm thấy chủ xe</h2><p>Hồ sơ này không còn hoạt động.</p><div class="empty-actions"><a class="btn btn-dark" href="./cars.html">Xem các xe khác</a></div></div>';
        grid.innerHTML = "";
    }
})();
