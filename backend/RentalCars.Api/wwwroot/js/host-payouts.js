// Quyết toán từng chuyến (tab thứ hai của trang Thu nhập).
Market.run(async () => {
    const rows = await Market.api("/hosts/payouts");
    const tone = (status) => (status === "Paid" ? "done" : ["Voided", "Rejected"].includes(status) ? "danger" : "wait");
    document.getElementById("payoutList").innerHTML = rows.length
        ? `<section class="market-panel"><div class="table-wrap"><table><thead><tr><th>Chuyến</th>${Market.user()?.role === "Admin" ? "<th>Chủ xe</th>" : ""}<th>Tiền thuê thuộc chủ xe</th><th>Hoa hồng</th><th>Thực nhận</th><th>Trạng thái</th><th>Tài khoản nhận / mã chuyển</th></tr></thead><tbody>${rows
              .map(
                  (p) => `<tr><td><a href="./trip.html?id=${p.bookingId}">#${p.bookingId}</a></td>${Market.user()?.role === "Admin" ? `<td>${escapeText(p.hostName || p.hostDisplayName || `#${p.hostUserId ?? ""}`)}</td>` : ""}<td class="money-cell">${Market.money(p.grossRental)}</td><td class="money-cell">${Market.money(p.commission)}</td><td class="money-cell"><strong>${Market.money(p.amount)}</strong></td><td><span class="trip-chip trip-chip--${tone(p.status)}">${escapeText(Market.status(p.status))}</span></td><td><small>${escapeText(p.bankAccountSnapshot || "—")}</small>${p.bankReference ? `<small>Mã chuyển: ${escapeText(p.bankReference)}</small>` : ""}</td></tr>`,
              )
              .join("")}</tbody></table></div></section>`
        : '<div class="tl-empty"><h2>Chưa có quyết toán</h2><p>Sau khi chuyến hoàn tất, sàn lập quyết toán và khoản tiền sẽ hiện ở đây.</p></div>';
});
