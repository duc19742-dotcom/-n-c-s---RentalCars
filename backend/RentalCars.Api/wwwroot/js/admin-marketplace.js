// Duyệt hồ sơ chủ xe và xe mới, khóa/mở chủ xe, đổi tài khoản nhận tiền theo yêu cầu.
const CAR_DOCUMENTS = { registrationDocumentUrl: "Đăng ký xe", inspectionDocumentUrl: "Đăng kiểm", insuranceDocumentUrl: "Bảo hiểm" };

function hostRow(host, carCount) {
    const suspended = host.status === "Suspended";
    const canToggle = suspended || host.status === "Approved";
    return `<tr>
        <td class="cell-title"><a href="./public-host.html?id=${Number(host.userId)}">${escapeText(host.displayName)}</a><small>Mã tài khoản ${Number(host.userId)}</small></td>
        <td>${escapeText(host.phoneNumber)}</td>
        <td>${escapeText(host.bankName)}<small>${escapeText(host.bankAccount)} · ${escapeText(host.bankAccountHolder)}</small></td>
        <td>${carCount}</td>
        <td><span class="trip-chip trip-chip--${suspended || host.status === "Rejected" ? "danger" : host.status === "Approved" ? "live" : "wait"}">${escapeText(Market.approval(host.status))}</span></td>
        <td class="table-actions"><button type="button" class="table-action" data-host-bank="${Number(host.userId)}">Đổi tài khoản</button>${canToggle ? `<button type="button" class="table-action" data-host-status="${Number(host.userId)}" data-resume="${suspended}">${suspended ? "Mở lại" : "Tạm khóa"}</button>` : ""}</td>
    </tr>`;
}
function pendingHostCard(host) {
    return `<article class="review-card">
        <h3>${escapeText(host.displayName)}</h3>
        <p data-risk-user="${Number(host.userId) || 0}"></p>
        <dl class="trip-facts"><div><dt>Điện thoại</dt><dd>${escapeText(host.phoneNumber)}</dd></div><div><dt>Nhận tiền</dt><dd>${escapeText(host.bankName)} · ${escapeText(host.bankAccount)} · ${escapeText(host.bankAccountHolder)}</dd></div></dl>
        <div class="market-photos"><figure><img data-private-image="${escapeText(host.identityDocumentUrl)}" alt="Giấy tờ chủ xe" /><figcaption>Giấy tờ tùy thân</figcaption></figure></div>
        <div class="button-row"><button type="button" data-review-host="${Number(host.userId)}" data-approve="true">Duyệt chủ xe</button><button type="button" class="secondary" data-review-host="${Number(host.userId)}" data-approve="false">Từ chối</button></div>
    </article>`;
}
function pendingCarCard(car, hostName) {
    const photos = car.images?.length ? car.images : [{ imageUrl: car.imageUrl }];
    return `<article class="review-card">
        <h3>${escapeText(car.brand)} ${escapeText(car.model)} ${Number(car.year) || ""}</h3>
        <dl class="trip-facts">
            <div><dt>Chủ xe</dt><dd>${escapeText(hostName)}</dd></div>
            <div><dt>Biển số</dt><dd>${escapeText(car.licensePlate)}</dd></div>
            <div><dt>Giá thuê</dt><dd>${Market.money(car.pricePerDay)}/ngày</dd></div>
            <div><dt>Số chỗ</dt><dd>${Number(car.seats) || "Chưa ghi"}</dd></div>
            <div><dt>Nơi nhận xe</dt><dd>${escapeText([car.rentalLocation, car.city].filter(Boolean).join(", "))}</dd></div>
            <div><dt>Hạn đăng kiểm</dt><dd>${escapeText(dayOnly(car.inspectionExpiresOn))}</dd></div>
            <div><dt>Hạn bảo hiểm</dt><dd>${escapeText(dayOnly(car.insuranceExpiresOn))}</dd></div>
        </dl>
        <div class="market-photos">${photos.map((photo) => `<img src="${escapeText(CarUI.thumb(photo.imageUrl, 480))}" alt="Ảnh xe" loading="lazy" />`).join("")}</div>
        <div id="carDocs${Number(car.id)}" class="market-photos"></div>
        <div class="button-row"><button type="button" data-review-car="${Number(car.id)}" data-approve="true">Duyệt xe</button><button type="button" class="secondary" data-review-car="${Number(car.id)}" data-approve="false">Từ chối</button></div>
    </article>`;
}
function dayOnly(value) {
    return value ? new Date(value).toLocaleDateString("vi-VN") : "Chưa ghi";
}
function auditRow(entry) {
    return `<tr><td>${Market.date(entry.createdAt)}</td><td>${entry.actorUserId ? `Tài khoản ${Number(entry.actorUserId)}` : "Hệ thống"}</td><td>${escapeText(entry.action)}<small>${escapeText(entry.entityType)} #${Number(entry.entityId)}</small></td><td>${escapeText(entry.details)}</td></tr>`;
}
async function loadCarDocuments(car) {
    const documents = await Market.api(`/hosts/cars/${car.id}/documents`);
    for (const button of document.querySelectorAll(`[data-review-car="${car.id}"]`)) button.dataset.rowVersion = documents.rowVersion;
    const area = document.getElementById(`carDocs${car.id}`);
    for (const [key, label] of Object.entries(CAR_DOCUMENTS)) {
        if (!documents[key]) continue;
        const figure = document.createElement("figure");
        const image = document.createElement("img");
        const caption = document.createElement("figcaption");
        image.alt = caption.textContent = label;
        figure.append(image, caption);
        area.append(figure);
        loadPrivateImage(image, documents[key]);
    }
    if (Object.keys(CAR_DOCUMENTS).every((key) => documents[key])) return;
    area.insertAdjacentHTML("beforeend", '<p class="trip-muted">Chủ xe chưa tải đủ giấy tờ xe nên chưa duyệt được.</p>');
    document.querySelector(`[data-review-car="${car.id}"][data-approve="true"]`).disabled = true;
}
async function loadMarketplace() {
    const [pendingHosts, pendingCars, hosts, audit, cars] = await Promise.all([
        Market.api("/hosts/pending"),
        Market.api("/hosts/cars/pending"),
        Market.api("/hosts"),
        Market.api("/hosts/audit"),
        Market.api("/cars"),
    ]);
    const nameOf = (userId) => hosts.find((host) => host.userId === userId)?.displayName || `Tài khoản ${userId}`;
    const countOf = (userId) => cars.filter((car) => car.ownerUserId === userId).length;
    document.getElementById("pendingListings").innerHTML = pendingCars.map((car) => pendingCarCard(car, nameOf(car.ownerUserId))).join("") || '<p class="trip-empty">Không có xe nào chờ duyệt.</p>';
    document.getElementById("pendingHosts").innerHTML = pendingHosts.map(pendingHostCard).join("") || '<p class="trip-empty">Không có hồ sơ nào chờ duyệt.</p>';
    document.getElementById("allHosts").innerHTML = `<div class="table-wrap"><table><thead><tr><th>Chủ xe</th><th>Điện thoại</th><th>Tài khoản nhận tiền</th><th>Số xe</th><th>Trạng thái</th><th></th></tr></thead><tbody>${hosts.map((host) => hostRow(host, countOf(host.userId))).join("")}</tbody></table></div>`;
    document.getElementById("platformAudit").innerHTML = audit.length ? `<div class="table-wrap"><table><thead><tr><th>Lúc</th><th>Người làm</th><th>Việc</th><th>Chi tiết</th></tr></thead><tbody>${audit.map(auditRow).join("")}</tbody></table></div>` : '<p class="trip-empty">Chưa có ghi nhận nào.</p>';
    for (const image of document.querySelectorAll("[data-private-image]")) loadPrivateImage(image, image.dataset.privateImage);
    if (typeof loadRiskBadges === "function") loadRiskBadges(document.getElementById("pendingHosts"));
    await Promise.all(pendingCars.map(loadCarDocuments));
}
document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-review-host],[data-review-car]");
    if (!button) return;
    const approve = button.dataset.approve === "true";
    const note = await UI.prompt(approve ? "Ghi chú kiểm duyệt" : "Lý do từ chối (bắt buộc)", { title: `${approve ? "Duyệt" : "Từ chối"} ${button.dataset.reviewHost ? "hồ sơ chủ xe" : "xe"}`, multiline: true, required: !approve, danger: !approve, okText: approve ? "Duyệt" : "Từ chối" });
    if (note === null) return;
    const path = button.dataset.reviewHost
        ? `/hosts/${button.dataset.reviewHost}/review`
        : `/hosts/cars/${button.dataset.reviewCar}/review`;
    Market.run(async () => {
        await Market.put(path, {
            approve: button.dataset.approve === "true",
            note,
            rowVersion: button.dataset.rowVersion || "",
        });
        await loadMarketplace();
    });
});
Market.run(loadMarketplace);

document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-host-status]");
    if (!button) return;
    const resume = button.dataset.resume === "true";
    const note = await UI.prompt("Lý do", { title: resume ? "Mở lại tài khoản chủ xe" : "Tạm khóa chủ xe", multiline: true, danger: !resume, okText: resume ? "Mở lại" : "Tạm khóa" });
    if (note)
        Market.run(async () => {
            await Market.put(`/hosts/${button.dataset.hostStatus}/suspension`, {
                approve: button.dataset.resume === "true",
                note,
            });
            await loadMarketplace();
        });
});

document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-host-bank]");
    if (!button) return;
    const data = await UI.form("Đổi tài khoản nhận tiền theo yêu cầu", [
        { name: "supportTicketId", label: "Mã yêu cầu hỗ trợ của chính chủ xe đã đối chiếu", type: "number", required: true, min: 1 },
        { name: "bankName", label: "Ngân hàng mới", required: true },
        { name: "account", label: "Số tài khoản mới", required: true, pattern: "[0-9]{6,30}" },
        { name: "holder", label: "Chủ tài khoản", required: true },
        { name: "reason", label: "Căn cứ đã xác minh", type: "textarea", required: true },
    ], { okText: "Đổi tài khoản" });
    if (!data) return;
    const supportTicketId = Number(data.supportTicketId);
    const { bankName, account, holder, reason } = data;
    if (bankName && account && holder && reason)
        Market.run(async () => {
            await Market.put(`/hosts/${button.dataset.hostBank}/bank`, {
                supportTicketId,
                bankName,
                account,
                holder,
                reason,
            });
            Market.message(
                "Đã đổi tài khoản. Khoản chi đã lập trước đó vẫn ghi tài khoản cũ, hãy kiểm tra trước khi chi.",
            );
        });
});
