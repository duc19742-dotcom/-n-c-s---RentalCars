// Luồng nhân viên: lọc cảnh báo → mở bằng chứng (hồ sơ, ảnh giấy tờ, đơn liên quan) → nhận kiểm tra → kết luận có ghi chú.
const riskParams = new URLSearchParams(location.search);
const riskFilter = document.getElementById("riskFilter");
let selectedRiskId = null;

document.getElementById("riskRuleSelect").innerHTML =
    '<option value="">Tất cả</option>' +
    Object.entries(RiskLabels.rules)
        .map(([value, label]) => `<option value="${value}">${escapeText(label)}</option>`)
        .join("");
if (riskParams.has("status")) riskFilter.status.value = riskParams.get("status");
if (riskParams.get("userId")) riskFilter.userId.value = riskParams.get("userId");

async function loadRiskAlerts() {
    const query = new URLSearchParams();
    for (const name of ["status", "severity", "rule", "userId"]) if (riskFilter[name].value) query.set(name, riskFilter[name].value);
    const result = await Market.api(`/risk-alerts?${query}`);
    const c = result.counts || {};
    document.getElementById("riskCounts").innerHTML = Object.entries(RiskLabels.statuses)
        .map(([key, label]) => `<div class="stat-card"><small>${label}</small><strong>${c[key] || 0}</strong></div>`)
        .join("");
    const items = result.items || [];
    document.getElementById("riskList").innerHTML = items.length
        ? `<table><thead><tr><th>Mức</th><th>Loại</th><th>Khách hàng</th><th>Nội dung</th><th>Phát hiện</th><th>Trạng thái</th></tr></thead><tbody>${items
              .map(
                  (a) => `<tr class="risk-row ${a.id === selectedRiskId ? "is-selected" : ""}" data-risk-id="${a.id}" tabindex="0">
                  <td>${RiskLabels.badge(a.severity)}</td><td>${escapeText(RiskLabels.rule(a.rule))}</td>
                  <td>#${a.userId} · ${escapeText(a.userName)}<br><small>${escapeText(a.userEmail)}${a.userActive ? "" : " · đã khóa"}</small></td>
                  <td>${escapeText(a.title)}</td><td><small>${Market.date(a.lastDetectedAt)}</small></td>
                  <td class="risk-status--${escapeText(a.status)}">${escapeText(RiskLabels.statuses[a.status] || a.status)}</td></tr>`,
              )
              .join("")}</tbody></table>`
        : '<p class="market-muted">Không có cảnh báo phù hợp bộ lọc.</p>';
}

function profileCard(p) {
    const license = p.license
        ? `<p>GPLX: <strong>${escapeText(p.license.licenseNumber)}</strong> · ${escapeText(p.license.fullName)} · ${escapeText(p.license.status)}</p>
           <div class="doc-compare"><figure><img data-private-image="${escapeText(p.license.frontImageUrl)}" alt="GPLX mặt trước"><figcaption>GPLX mặt trước</figcaption></figure>
           <figure><img data-private-image="${escapeText(p.license.backImageUrl)}" alt="GPLX mặt sau"><figcaption>GPLX mặt sau</figcaption></figure></div>`
        : '<p class="market-muted">Chưa nộp GPLX.</p>';
    const host = p.host
        ? `<p>Chủ xe: ${escapeText(p.host.displayName)} · ${escapeText(Market.approval(p.host.status))} · ĐT ${escapeText(p.host.phoneNumber)} · TK ngân hàng ****${escapeText(p.host.bankAccountTail)}</p>
           <div class="doc-compare"><figure><img data-private-image="${escapeText(p.host.identityDocumentUrl)}" alt="Giấy tờ chủ xe"><figcaption>Giấy tờ định danh chủ xe</figcaption></figure></div>`
        : "";
    return `<article class="market-panel"><h3>${p.isSubject ? "Tài khoản bị cảnh báo" : "Tài khoản liên quan"}: #${p.id} · ${escapeText(p.fullName)}</h3>
        <p>${escapeText(p.email)} · ${escapeText(p.phoneNumber)} · ${escapeText(p.role)} · ${p.isActive ? "Đang hoạt động" : "<strong>Đã khóa</strong>"}</p>
        ${license}${host}<div class="market-actions"><a href="./risk-alerts.html?userId=${p.id}&status=">Mọi cảnh báo của tài khoản này</a></div></article>`;
}

function evidenceBlock(alert) {
    let evidence = {};
    try {
        evidence = JSON.parse(alert.evidenceJson || "{}");
    } catch {
        return "";
    }
    if (alert.rule !== "DuplicateDocument" || !evidence.document) return "";
    const figure = (doc, caption) =>
        `<figure><img data-private-image="${escapeText(doc.url)}" alt="${escapeText(caption)}"><figcaption>${escapeText(caption)}</figcaption></figure>`;
    return `<h3>So sánh ảnh giấy tờ</h3><div class="doc-compare">
        ${figure(evidence.document, `Tài khoản #${evidence.document.userId} · ${RiskLabels.sources[evidence.document.source] || evidence.document.source} (ảnh mới)`)}
        ${(evidence.matches || []).map((m) => figure(m, `Tài khoản #${m.userId} · ${RiskLabels.sources[m.source] || m.source} · ${m.exact ? "trùng file 100%" : `khác ${m.distance}/256 bit`}`)).join("")}</div>`;
}

async function loadRiskDetail(id) {
    selectedRiskId = id;
    const d = await Market.api(`/risk-alerts/${id}`);
    const a = d.alert;
    const open = a.status === "Open" || a.status === "InReview";
    const admin = Market.user()?.role === "Admin";
    const panel = document.getElementById("riskDetail");
    panel.hidden = false;
    panel.innerHTML = `<h2>${RiskLabels.badge(a.severity)} ${escapeText(a.title)}</h2>
        <p><strong>${escapeText(RiskLabels.rule(a.rule))}</strong> · <span class="risk-status--${escapeText(a.status)}">${escapeText(RiskLabels.statuses[a.status] || a.status)}</span>
        · Phát hiện ${Market.date(a.createdAt)} · Cập nhật ${Market.date(a.lastDetectedAt)}</p>
        <p>${escapeText(a.details)}</p>
        ${a.reviewerUserId ? `<p>Nhân viên #${a.reviewerUserId}${a.reviewedAt ? ` kết luận lúc ${Market.date(a.reviewedAt)}` : " đang kiểm tra"}${a.reviewNote ? `: ${escapeText(a.reviewNote)}` : ""}</p>` : ""}
        ${
            open
                ? `<form id="riskReviewForm" class="market-form"><label>Ghi chú kiểm tra / căn cứ kết luận<textarea name="note" maxlength="2000"></textarea></label>
                ${admin ? `<label class="inline-check"><input type="checkbox" name="lockAccount"> Khóa tài khoản #${a.userId} khi xác nhận bất thường (thu hồi phiên đăng nhập)</label>` : ""}
                <div class="market-actions">${a.status === "Open" ? '<button type="button" data-review="InReview">Nhận kiểm tra</button>' : ""}
                <button type="button" data-review="Confirmed" class="danger">Xác nhận bất thường</button><button type="button" data-review="Dismissed">Không vi phạm</button></div></form>`
                : ""
        }
        ${evidenceBlock(a)}
        <h3>Tài khoản</h3>${d.profiles.map(profileCard).join("")}
        ${
            d.bookings.length
                ? `<h3>Đơn liên quan</h3><div class="market-table"><table><thead><tr><th>Đơn</th><th>Xe</th><th>Thời gian thuê</th><th>Giá trị</th><th>Tạo lúc</th><th>Trạng thái</th></tr></thead><tbody>${d.bookings
                      .map(
                          (b) => `<tr><td><a href="./trip.html?id=${b.id}">#${b.id}</a></td><td>${escapeText(b.car)}</td><td>${Market.date(b.startDate)} → ${Market.date(b.endDate)}</td>
                          <td>${Market.money(b.totalPrice)}</td><td>${Market.date(b.createdAt)}</td><td>${escapeText(Market.status(b.status))}</td></tr>`,
                      )
                      .join("")}</tbody></table></div>`
                : ""
        }
        ${d.history.length ? `<h3>Cảnh báo khác của tài khoản</h3>${d.history.map((h) => `<p><a href="#" data-risk-id="${h.id}">#${h.id}</a> · ${RiskLabels.badge(h.severity)} ${escapeText(h.title)} · ${escapeText(RiskLabels.statuses[h.status] || h.status)} · ${Market.date(h.createdAt)}</p>`).join("")}` : ""}`;
    panel.querySelectorAll("[data-private-image]").forEach((image) => loadPrivateImage(image, image.dataset.privateImage));
    panel.scrollIntoView({ behavior: "smooth" });
    await loadRiskAlerts();
}

document.addEventListener("click", (event) => {
    const row = event.target.closest("[data-risk-id]");
    const review = event.target.closest("[data-review]");
    if (row) {
        event.preventDefault();
        Market.run(() => loadRiskDetail(Number(row.dataset.riskId)));
    }
    if (review) {
        const form = document.getElementById("riskReviewForm");
        const status = review.dataset.review;
        const lockAccount = Boolean(form.lockAccount?.checked);
        if (status !== "InReview" && !form.note.value.trim()) return Market.message("Cần ghi rõ căn cứ khi kết luận.", true);
        Market.run(async () => {
            if (lockAccount && !(await UI.confirm("Người dùng sẽ bị đăng xuất và không đăng nhập được nữa.", { title: "Khóa tài khoản", okText: "Khóa tài khoản", danger: true }))) return;
            await Market.put(`/risk-alerts/${selectedRiskId}/review`, { status, note: form.note.value, lockAccount });
            Market.message("Đã cập nhật cảnh báo.");
            await loadRiskDetail(selectedRiskId);
        });
    }
});
document.addEventListener("keydown", (event) => {
    const row = event.target.closest?.("tr[data-risk-id]");
    if (row && event.key === "Enter") Market.run(() => loadRiskDetail(Number(row.dataset.riskId)));
});
riskFilter.addEventListener("submit", (event) => {
    event.preventDefault();
    Market.run(loadRiskAlerts);
});
document.getElementById("riskScan").addEventListener("click", () =>
    Market.run(async () => {
        const result = await Market.post("/risk-alerts/scan");
        Market.message(`Đã quét xong: ${result.changes} cảnh báo mới/cập nhật.`);
        await loadRiskAlerts();
    }),
);
Market.run(loadRiskAlerts);
