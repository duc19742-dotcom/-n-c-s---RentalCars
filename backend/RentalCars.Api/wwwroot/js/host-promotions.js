async function loadPromotions() {
    const rows = await Market.api("/promotions");
    document.getElementById("promotionList").innerHTML = rows
        .map(
            (p) =>
                `<article class="market-panel"><strong>${escapeText(p.code)}</strong> · ${p.percent}% tối đa ${Market.money(p.maximumDiscount)} · ${p.maxUses} lượt · ${Market.date(p.expiresAt)}</article>`,
        )
        .join("");
}
Market.run(loadPromotions);
document.getElementById("promotionForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    for (const key of ["percent", "maximumDiscount", "maxUses"]) data[key] = Number(data[key]);
    data.expiresAt = new Date(data.expiresAt).toISOString();
    Market.run(async () => {
        await Market.post("/promotions", data);
        await loadPromotions();
    });
});
