// Khoản chi từng chuyến (tab thứ hai của trang Thu nhập).
// Admin chọn một hoặc nhiều khoản, chuyển tiền ở ngân hàng rồi nhập mã giao dịch để ghi nhận.
const payoutAdmin = Market.user()?.role === "Admin";
const PAYOUT_STATUS = { Pending: ["wait", "Chờ chi"], Paid: ["done", "Đã chi"], Voided: ["danger", "Đã hủy"] };
let payouts = [];

function payoutRow(p) {
    const [tone, label] = PAYOUT_STATUS[p.status] || ["wait", Market.status(p.status)];
    const pending = p.status === "Pending";
    const noTransfer = p.bankReference === "KHONG-CAN-CHUYEN";
    return `<tr>
        ${payoutAdmin ? `<td>${pending ? `<input type="checkbox" data-payout="${Number(p.bookingId)}" aria-label="Chọn khoản của chuyến #${Number(p.bookingId)}">` : ""}</td>` : ""}
        <td class="cell-title"><a href="./trip.html?id=${Number(p.bookingId)}">#${Number(p.bookingId)}</a><small>${escapeText(p.carName)}</small></td>
        ${payoutAdmin ? `<td>${escapeText(p.hostName || `Tài khoản ${p.hostUserId}`)}</td>` : ""}
        <td class="money-cell">${Market.money(p.grossRental)}</td>
        <td class="money-cell">−${Market.money(p.commission)}</td>
        <td class="money-cell">${p.cashCollected ? `−${Market.money(p.cashCollected)}` : "—"}</td>
        <td class="money-cell"><strong>${Market.money(p.amount)}</strong></td>
        <td>${escapeText(p.bankName)}<small>${escapeText(p.bankAccount)} · ${escapeText(p.bankAccountHolder)}</small></td>
        <td><span class="trip-chip trip-chip--${tone}">${escapeText(label)}</span>${pending ? "" : `<small>${noTransfer ? "Chủ xe đã thu đủ" : escapeText(p.bankReference)}</small>`}</td>
    </tr>`;
}
function renderPayouts() {
    const pending = payouts.filter((p) => p.status === "Pending");
    const box = document.getElementById("payoutList");
    if (!payouts.length) {
        box.innerHTML = '<div class="tl-empty"><h2>Chưa có khoản nào</h2><p>Chuyến hoàn tất và khách trả đủ tiền là khoản chi tự hiện ở đây.</p></div>';
        return;
    }
    const bar = payoutAdmin && pending.length ? `<div class="payout-bar"><p id="payoutPicked"></p><button type="button" class="primary" id="payoutPay" disabled>Ghi nhận đã chuyển</button></div>` : "";
    box.innerHTML = `<section class="market-panel">${bar}<div class="table-wrap"><table><thead><tr>${payoutAdmin ? "<th></th>" : ""}<th>Chuyến</th>${payoutAdmin ? "<th>Chủ xe</th>" : ""}<th>Khách trả</th><th>Hoa hồng</th><th>Đã thu tay</th><th>Sàn chuyển</th><th>Tài khoản nhận</th><th>Trạng thái</th></tr></thead><tbody>${payouts.map(payoutRow).join("")}</tbody></table></div></section>`;
    renderPicked();
}
function pickedPayouts() {
    const ids = [...document.querySelectorAll("[data-payout]:checked")].map((input) => Number(input.dataset.payout));
    return payouts.filter((p) => ids.includes(p.bookingId));
}
function renderPicked() {
    const text = document.getElementById("payoutPicked");
    if (!text) return;
    const picked = pickedPayouts();
    const total = picked.reduce((sum, p) => sum + Number(p.amount), 0);
    text.textContent = picked.length ? `Đã chọn ${picked.length} khoản, tổng ${Market.money(total)}` : "Chọn khoản bạn vừa chuyển ở ngân hàng.";
    document.getElementById("payoutPay").disabled = !picked.length;
}
async function loadPayouts() {
    payouts = await Market.api("/hosts/payouts");
    renderPayouts();
}
document.getElementById("payoutList").addEventListener("change", renderPicked);
document.getElementById("payoutList").addEventListener("click", (event) => {
    if (event.target.id !== "payoutPay") return;
    const picked = pickedPayouts();
    if (!picked.length) return;
    Market.run(async () => {
        const lines = picked.map((p) => `${p.hostName}: ${Market.money(p.amount)} vào ${p.bankName} ${p.bankAccount}`).join("; ");
        const reference = await UI.prompt("Mã giao dịch ngân hàng", { title: picked.length > 1 ? `Đã chuyển ${picked.length} khoản` : "Đã chuyển cho chủ xe", message: `${lines}.`, okText: "Ghi nhận" });
        if (!reference) return;
        const { paid, failed } = await Market.post("/host-payouts/pay-batch", { bookingIds: picked.map((p) => p.bookingId), bankReference: reference });
        if (paid.length) UI.toast(`Đã ghi nhận ${paid.length} khoản. Chủ xe đã được báo.`, "success");
        for (const item of failed) UI.toast(`Chuyến #${item.bookingId}: ${item.message}`, "error");
        await loadPayouts();
    });
});
Market.run(loadPayouts);
