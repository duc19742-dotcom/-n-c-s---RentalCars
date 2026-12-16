// Tổng hợp thu nhập theo xe (tab đầu của trang Thu nhập).
// Admin dùng chung trang này để xem toàn sàn: đổi tiêu đề và nhãn cho đúng góc nhìn.
const earningAdmin = Market.user()?.role === "Admin";
if (earningAdmin) {
    document.title = "Báo cáo & quyết toán sàn - Rental Cars";
    document.querySelector(".host-head h1").textContent = "Báo cáo & quyết toán sàn";
    document.querySelector(".host-head .eyebrow").textContent = "Quản trị";
    document.querySelector('[data-tab="payouts"]').textContent = "Quyết toán cho chủ xe";
}
Market.run(async () => {
    const report = await Market.api("/revenue-report");
    document.getElementById("revenueReport").innerHTML = `<div class="dash-kpis">
            <div class="dash-kpi"><span>${earningAdmin ? "Đã chi cho chủ xe" : "Đã nhận từ sàn"}</span><strong>${Market.money(report.paidToHosts)}</strong><em class="dash-trend">tổng các khoản đã chi</em></div>
            <div class="dash-kpi"><span>Đang chờ chi</span><strong>${Market.money(report.pendingPayouts || 0)}</strong><em class="dash-trend">sàn sẽ chuyển sau khi quyết toán</em></div>
            <div class="dash-kpi"><span>Hoa hồng sàn</span><strong>${Market.money(report.recognizedCommission)}</strong><em class="dash-trend">đã trừ vào các khoản đã chi</em></div>
            <div class="dash-kpi"><span>Chuyến hoàn tất</span><strong>${report.completedTrips}</strong><em class="dash-trend">tính trên mọi xe</em></div>
        </div>
        <section class="market-panel"><h2>Theo từng xe</h2>${
            report.cars.length
                ? `<div class="table-wrap"><table><thead><tr><th>Xe</th><th>Chuyến hoàn tất</th><th>Đã nhận</th><th>Hoa hồng sàn</th></tr></thead><tbody>${report.cars
                      .map((c) => `<tr><td class="cell-title">${escapeText(c.carName)}</td><td>${c.completedTrips}</td><td class="money-cell">${Market.money(c.paidToHost)}</td><td class="money-cell">${Market.money(c.commission)}</td></tr>`)
                      .join("")}</tbody></table></div>`
                : '<p class="trip-empty">Chưa có xe nào có chuyến hoàn tất.</p>'
        }</section>`;
});
// Chuyển tab; host-reports.html cũ chuyển sang đây với ?tab=summary.
(() => {
    const tabs = document.getElementById("earningTabs");
    if (!tabs) return;
    const show = (key) => {
        tabs.querySelectorAll("[data-tab]").forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.tab === key)));
        document.querySelectorAll("[data-panel]").forEach((panel) => (panel.hidden = panel.dataset.panel !== key));
    };
    tabs.addEventListener("click", (event) => {
        const tab = event.target.closest("[data-tab]");
        if (!tab) return;
        show(tab.dataset.tab);
        const url = new URL(location.href);
        url.searchParams.set("tab", tab.dataset.tab);
        history.replaceState(null, "", url);
    });
    show(new URLSearchParams(location.search).get("tab") === "payouts" ? "payouts" : "summary");
})();
