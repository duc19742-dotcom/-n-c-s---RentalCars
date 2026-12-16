// Trang thông báo: cả dòng bấm được, mở thẳng đơn liên quan (đường dẫn tính trong SiteNotes.href ở site.js).
(() => {
    const list = document.getElementById("notificationList");
    const tools = document.getElementById("notificationTools");
    let rows = [];
    let onlyUnread = false;

    function render() {
        const shown = onlyUnread ? rows.filter((n) => !n.isRead) : rows;
        const unread = rows.filter((n) => !n.isRead).length;
        tools.innerHTML = `
            <div class="note-filter" role="group" aria-label="Lọc thông báo">
                <button type="button" data-filter="all" aria-pressed="${!onlyUnread}">Tất cả <span>${rows.length}</span></button>
                <button type="button" data-filter="unread" aria-pressed="${onlyUnread}">Chưa đọc <span>${unread}</span></button>
            </div>
            ${unread ? '<button type="button" class="btn-link" data-read-all>Đánh dấu đã đọc hết</button>' : ""}`;
        list.innerHTML = shown.length
            ? `<ul class="note-list">${shown
                  .map(
                      (n) => `<li><a class="note-item${n.isRead ? "" : " is-unread"}" href="${SiteNotes.href(n)}" data-note="${n.id}">
                          <span class="note-text">${escapeText(n.message)}</span>
                          <span class="note-meta">${n.bookingId ? `<b>Chuyến #${n.bookingId}</b> · ` : ""}<time datetime="${escapeText(n.createdAt)}" title="${escapeText(Market.date(n.createdAt))}">${SiteNotes.ago(n.createdAt)}</time></span>
                          <span class="note-go" aria-hidden="true">${SiteIcons.arrow}</span></a></li>`,
                  )
                  .join("")}</ul>`
            : `<div class="note-empty"><strong>${onlyUnread ? "Bạn đã đọc hết thông báo" : "Chưa có thông báo nào"}</strong><p>Khi đơn thuê có thay đổi (chủ xe duyệt, tiền về, giao xe…), thông báo sẽ hiện ở đây và trên chuông góc phải.</p></div>`;
    }

    Market.run(async () => {
        rows = await Market.api("/notifications");
        render();
    });

    tools.addEventListener("click", (event) => {
        const filter = event.target.closest("[data-filter]");
        if (filter) {
            onlyUnread = filter.dataset.filter === "unread";
            render();
        }
        if (event.target.closest("[data-read-all]"))
            Market.run(async () => {
                await Market.put("/notifications/read-all");
                rows.forEach((n) => (n.isRead = true));
                SiteNotes.items.forEach((n) => (n.isRead = true));
                const menu = document.getElementById("mainMenu");
                if (menu) siteNotesBadge(menu);
                render();
                UI.toast?.("Đã đánh dấu đọc hết thông báo.");
            });
    });

    list.addEventListener("click", (event) => {
        const note = event.target.closest("[data-note]");
        if (!note) return;
        const row = rows.find((n) => n.id === Number(note.dataset.note));
        if (row) row.isRead = true;
        SiteNotes.markRead(note.dataset.note);
    });
    // Đánh dấu đọc hết từ chuông khi đang ở trang này.
    document.addEventListener("site:notes-read", () => {
        rows.forEach((n) => (n.isRead = true));
        render();
    });
})();
