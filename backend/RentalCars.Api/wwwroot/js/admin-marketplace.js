async function loadMarketplace() {
    const [hosts, cars, all, audit] = await Promise.all([
        Market.api("/hosts/pending"),
        Market.api("/hosts/cars/pending"),
        Market.api("/hosts"),
        Market.api("/hosts/audit"),
    ]);
    document.getElementById("platformAudit").innerHTML = audit
        .map(
            (a) =>
                `<p>${Market.date(a.createdAt)} · User #${a.actorUserId || "hệ thống"} · ${escapeText(a.entityType)} #${a.entityId} · ${escapeText(a.action)}<details><summary>Chi tiết</summary><pre>${escapeText(a.details)}</pre></details></p>`,
        )
        .join("");
    document.getElementById("allHosts").innerHTML = all
        .map(
            (h) =>
                `<p>#${h.userId} · ${escapeText(h.displayName)} · ${escapeText(Market.status(h.status))} <button data-host-bank="${h.userId}">Đổi tài khoản theo yêu cầu</button> ${["Approved", "Suspended"].includes(h.status) ? `<button data-host-status="${h.userId}" data-resume="${h.status === "Suspended"}">${h.status === "Suspended" ? "Mở lại" : "Tạm khóa"}</button>` : ""}</p>`,
        )
        .join("");
    document.getElementById("pendingHosts").innerHTML =
        hosts
            .map(
                (h) =>
                    `<article class="market-panel"><h3>${escapeText(h.displayName)} · User #${h.userId}</h3><p data-risk-user="${Number(h.userId) || 0}"></p><p>${escapeText(h.phoneNumber)}</p><p>${escapeText(h.bankName)} · ${escapeText(h.bankAccount)} · ${escapeText(h.bankAccountHolder)}</p><img data-private-image="${escapeText(h.identityDocumentUrl)}" width="220" alt="Giấy tờ chủ xe"><div class="market-actions"><button data-review-host="${h.userId}" data-approve="true">Duyệt</button><button data-review-host="${h.userId}" data-approve="false">Từ chối</button></div></article>`,
            )
            .join("") || "Không có hồ sơ chờ duyệt.";
    document.getElementById("pendingListings").innerHTML =
        cars
            .map(
                (c) =>
                    `<article class="market-panel"><h3>#${c.id} · ${escapeText(c.brand)} ${escapeText(c.model)} · ${escapeText(c.licensePlate)}</h3><p>Chủ xe #${c.ownerUserId} · ${Market.money(c.pricePerDay)} · ${c.seats || "?"} chỗ · ${escapeText(c.city)}</p><p>Hạn đăng kiểm ${Market.date(c.inspectionExpiresOn)} · Bảo hiểm ${Market.date(c.insuranceExpiresOn)}</p><div class="market-photos">${(c.images?.length ? c.images : [{ imageUrl: c.imageUrl }]).map((i) => `<img src="${safeImageUrl(i.imageUrl)}" alt="Ảnh xe cần kiểm duyệt">`).join("")}</div><div id="carDocs${c.id}" class="market-photos"></div><div class="market-actions"><button data-review-car="${c.id}" data-approve="true">Duyệt xe</button><button data-review-car="${c.id}" data-approve="false">Từ chối</button></div></article>`,
            )
            .join("") || "Không có xe chờ duyệt.";
    for (const image of document.querySelectorAll("[data-private-image]"))
        loadPrivateImage(image, image.dataset.privateImage);
    if (typeof loadRiskBadges === "function") loadRiskBadges(document.getElementById("pendingHosts"));
    for (const c of cars) {
        const documents = await Market.api(`/hosts/cars/${c.id}/documents`);
        const area = document.getElementById(`carDocs${c.id}`);
        document
            .querySelectorAll(`[data-review-car="${c.id}"]`)
            .forEach((button) => (button.dataset.rowVersion = documents.rowVersion));
        for (const [label, url] of Object.entries(documents).filter(([label]) =>
            label.endsWith("DocumentUrl"),
        )) {
            const figure = document.createElement("figure");
            const image = document.createElement("img");
            image.alt = label;
            figure.append(image);
            area.append(figure);
            loadPrivateImage(image, url);
        }
    }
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

document.getElementById("assignLegacyCar").addEventListener("click", async () => {
    const data = await UI.form("Gán xe cũ cho chủ xe", [
        { name: "id", label: "Mã xe cũ chưa có chủ", type: "number", required: true, min: 1 },
        { name: "ownerUserId", label: "Mã tài khoản chủ xe đã được duyệt", type: "number", required: true, min: 1 },
    ], { okText: "Gán xe" });
    const id = Number(data?.id),
        ownerUserId = Number(data?.ownerUserId);
    if (id && ownerUserId)
        Market.run(async () => {
            await Market.put(`/hosts/cars/${id}/owner`, { ownerUserId });
            Market.message("Đã gán xe; chủ xe cần bổ sung giấy tờ và gửi kiểm duyệt lại.");
        });
});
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
                "Đã cập nhật. Các khoản quyết toán đã tạo vẫn giữ tài khoản snapshot cũ; kiểm tra trước khi chi.",
            );
        });
});
