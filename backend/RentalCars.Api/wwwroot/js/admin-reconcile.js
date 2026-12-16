// Đối soát tập trung: gom giao dịch của mọi chuyến trên sàn, xử lý bằng đúng các hành động của trang chuyến
// (trip-payments.js), nên quy tắc và hộp thoại giống hệt khi xử lý trong từng chuyến.
const RECONCILE_TABS = [
    ["confirm", "Chờ đối soát", ["PendingConfirmation"]],
    ["refund", "Chờ hoàn tiền", ["PendingRefund"]],
    ["transfer", "Chờ khách chuyển", ["PendingTransfer", "PartiallyPaid"]],
    ["done", "Đã xử lý", null],
];
const reconcileState = { rows: [], tab: new URLSearchParams(location.search).get("tab") || "confirm" };

function reconcileTone(status) {
    if (status === "Paid") return "done";
    if (["Voided", "Rejected"].includes(status)) return "danger";
    if (status === "PendingConfirmation" || status === "PendingRefund") return "wait";
    return "ok";
}
function reconcileGroup(status) {
    const found = RECONCILE_TABS.find(([, , statuses]) => statuses?.includes(status));
    return found ? found[0] : "done";
}
function renderReconcile() {
    const counts = Object.fromEntries(RECONCILE_TABS.map(([key]) => [key, 0]));
    for (const row of reconcileState.rows) counts[reconcileGroup(row.tx.status)] += 1;
    document.getElementById("reconcileTabs").innerHTML = RECONCILE_TABS.map(
        ([key, label]) => `<button type="button" role="tab" data-tab="${key}" aria-selected="${key === reconcileState.tab}">${label}<span>${counts[key]}</span></button>`,
    ).join("");
    const rows = reconcileState.rows
        .filter((row) => reconcileGroup(row.tx.status) === reconcileState.tab)
        .sort((a, b) => new Date(b.tx.createdAt || 0) - new Date(a.tx.createdAt || 0));
    const empty = {
        confirm: "Không có khoản nào chờ đối soát. Khi khách bấm “Tôi đã chuyển tiền”, khoản đó sẽ hiện ở đây.",
        refund: "Không có khoản hoàn tiền nào đang chờ.",
        transfer: "Không có khoản nào đang chờ khách chuyển.",
        done: "Chưa có khoản nào đã xử lý.",
    }[reconcileState.tab];
    document.getElementById("reconcileList").innerHTML = rows.length
        ? `<div class="table-wrap"><table><thead><tr><th>Khoản</th><th>Chuyến</th><th>Khách</th><th>Số tiền</th><th>Nội dung chuyển</th><th>Tạo lúc</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${rows
              .map(({ booking: b, tx: t }) => {
                  const actions =
                      t.status === "PendingConfirmation"
                          ? `<button type="button" class="table-action table-action--success" data-action="confirm-payment" data-tx="${t.id}" data-booking="${b.id}">Xác nhận đã nhận</button><button type="button" class="table-action" data-action="reject-payment" data-tx="${t.id}" data-booking="${b.id}">Từ chối</button>`
                          : t.status === "PendingRefund"
                            ? `<button type="button" class="table-action table-action--success" data-action="refund" data-tx="${t.id}" data-booking="${b.id}">Ghi nhận đã hoàn</button>`
                            : `<a class="table-action" href="./trip.html?id=${b.id}">Xem chuyến</a>`;
                  return `<tr>
                    <td class="cell-title">${escapeText(Market.status(t.kind))}<small>#${t.id}</small></td>
                    <td><a href="./trip.html?id=${b.id}">#${b.id}</a><small>${escapeText(b.car.brand)} ${escapeText(b.car.model)}</small></td>
                    <td>${escapeText(b.customer?.fullName || "—")}</td>
                    <td class="money-cell">${Market.money(t.amount)}${t.expectedAmount && t.expectedAmount !== t.amount ? `<small>dự kiến ${Market.money(t.expectedAmount)}</small>` : ""}</td>
                    <td><code class="reconcile-code">${escapeText(t.transferContent || "—")}</code>${t.bankReference ? `<small>Mã NH: ${escapeText(t.bankReference)}</small>` : ""}</td>
                    <td>${Market.date(t.createdAt)}</td>
                    <td><span class="trip-chip trip-chip--${reconcileTone(t.status)}">${escapeText(Market.status(t.status))}</span></td>
                    <td class="table-actions">${actions}</td>
                </tr>`;
              })
              .join("")}</tbody></table></div>`
        : `<p class="trip-empty">${empty}</p>`;
}
// Tiền về nhưng không khớp đơn: chi tiết do webhook ngân hàng ghi lại (JSON).
function renderUnmatched(items) {
    const panel = document.getElementById("unmatchedPanel");
    panel.hidden = !items.length;
    if (!items.length) return;
    document.getElementById("unmatchedList").innerHTML = `<div class="table-wrap"><table><thead><tr><th>Mã ngân hàng</th><th>Số tiền</th><th>Nội dung chuyển</th><th>Thời gian</th><th>Cổng</th></tr></thead><tbody>${items
        .map((item) => {
            let d = {};
            try {
                d = JSON.parse(item.details || "{}");
            } catch {
                /* Chi tiết không phải JSON: hiện nguyên văn. */
            }
            return `<tr><td>${escapeText(d.reference || "—")}</td><td class="money-cell">${Market.money(d.TransferAmount ?? d.transferAmount ?? 0)}</td><td><code class="reconcile-code">${escapeText(d.Content ?? d.content ?? item.details)}</code></td><td>${Market.date(d.TransactionDate ?? d.transactionDate ?? item.createdAt)}</td><td>${escapeText(d.Gateway ?? d.gateway ?? "")}</td></tr>`;
        })
        .join("")}</tbody></table></div>`;
}
async function loadReconcile() {
    const [bookings, settings, legacy, unmatched] = await Promise.all([
        Market.api("/rental-bookings"),
        Market.api("/public-settings"),
        Market.api("/payments").catch(() => []),
        Market.api("/payments/unmatched").catch(() => []),
    ]);
    if (settings.payments?.autoConfirm)
        document.getElementById("reconcileIntro").insertAdjacentHTML(
            "beforeend",
            " Khoản chuyển đúng nội dung được <strong>ngân hàng tự xác nhận</strong>; ở đây chỉ còn các khoản cần người kiểm tra.",
        );
    renderUnmatched(Array.isArray(unmatched) ? unmatched : []);
    reconcileState.rows = bookings.flatMap((booking) => (booking.transactions || []).map((tx) => ({ booking, tx })));
    document.getElementById("reconcileBank").innerHTML = `<span>Tài khoản nhận tiền của sàn</span><strong>${escapeText(settings.bank.name)} · ${escapeText(settings.bank.account)}</strong> · ${escapeText(settings.bank.holder)}`;
    const legacyPending = (legacy || []).filter((payment) => !/paid|confirmed|rejected|cancel/i.test(payment.status || "")).length;
    document.getElementById("legacyPayments").innerHTML = legacyPending
        ? `Còn <strong>${legacyPending}</strong> khoản của đơn cũ (trước khi có sàn) chờ xử lý tại <a href="./admin-payments.html">Thanh toán cũ</a>.`
        : "";
    renderReconcile();
}
document.getElementById("reconcileTabs").addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (!button) return;
    reconcileState.tab = button.dataset.tab;
    const url = new URL(location.href);
    url.searchParams.set("tab", reconcileState.tab);
    history.replaceState(null, "", url);
    renderReconcile();
});
document.getElementById("reconcileList").addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const row = reconcileState.rows.find((item) => item.tx.id === Number(button.dataset.tx) && item.booking.id === Number(button.dataset.booking));
    if (!row) return;
    Market.run(async () => {
        button.disabled = true;
        try {
            const changed = await TripFeatureActions.run(button.dataset.action, row.tx.id, row.booking);
            if (!changed) return;
            UI.toast(`Đã cập nhật khoản #${row.tx.id} của chuyến #${row.booking.id}`, "success");
            await loadReconcile();
        } finally {
            button.disabled = false;
        }
    });
});
Market.run(loadReconcile);
