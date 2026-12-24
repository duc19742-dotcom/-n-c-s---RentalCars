// Xe đã lưu: đăng nhập thì lấy theo tài khoản, chưa đăng nhập thì lấy danh sách lưu trên máy này.
(async () => {
    const grid = document.getElementById("favoriteCars");
    const note = document.getElementById("favoriteNote");
    const signedIn = !!localStorage.getItem("token");
    const empty = '<div class="empty"><h2 class="h3">Chưa lưu xe nào</h2><p>Bấm hình trái tim trên thẻ xe để lưu lại và so sánh sau.</p><div class="empty-actions"><a class="btn btn-dark" href="./cars.html">Tìm xe</a></div></div>';
    grid.innerHTML = CarUI.skeleton(3);
    try {
        await Favorites.load();
        const cars = signedIn
            ? await Market.api("/favorites", { soft: true })
            : (await Promise.allSettled(Favorites.list().map((id) => Market.api(`/cars/${id}`, { soft: true })))).filter((result) => result.status === "fulfilled").map((result) => result.value);
        if (!signedIn && cars.length) note.innerHTML = 'Danh sách đang lưu trên máy này. <a href="./login.html?next=favorites.html">Đăng nhập</a> để xem được trên máy khác.';
        grid.innerHTML = cars.map((car) => CarUI.card(car, { heading: "h2" })).join("") || empty;
        SiteMotion.refresh(grid);
    } catch (error) {
        grid.innerHTML = `<p>${escapeText(error.message)}</p>`;
    }
    // Bỏ lưu thì gỡ thẻ khỏi trang.
    document.addEventListener("site:favorite", ({ detail }) => {
        if (detail.saved) return;
        grid.querySelector(`[data-car-id="${detail.id}"]`)?.remove();
        if (!grid.children.length) grid.innerHTML = empty;
    });
})();
