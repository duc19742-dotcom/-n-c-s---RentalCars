// Đánh giá công khai chỉ đọc; backend chỉ nhận đánh giá từ khách của chuyến hoàn tất.
(async () => {
    const id = Number(new URLSearchParams(location.search).get("carId"));
    if (!id) return;
    try {
        const reviews = await Market.api(`/car-reviews/${id}`);
        const section = document.createElement("section");
        section.className = "market-panel";
        section.innerHTML =
            "<h2>Đánh giá sau chuyến đi</h2>" +
            (reviews
                .map(
                    (r) =>
                        `<article><strong>${r.rating}/5</strong><p>${escapeText(r.comment)}</p><small>${Market.date(r.createdAt)}</small></article>`,
                )
                .join("") || "<p>Chưa có đánh giá từ chuyến hoàn tất.</p>");
        document.querySelector(".container").append(section);
    } catch {
        /* Không ngăn luồng đặt xe khi phần đánh giá chưa tải được. */
    }
})();
