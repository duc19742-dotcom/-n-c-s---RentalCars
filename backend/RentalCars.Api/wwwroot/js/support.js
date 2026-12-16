document.querySelector('[name="bookingId"]').value =
    new URLSearchParams(location.search).get("bookingId") || "";
async function loadTickets() {
    const tickets = await Market.api("/support-tickets");
    document.getElementById("supportList").innerHTML =
        tickets
            .map(
                (t) =>
                    `<article class="market-panel"><h2>#${t.id} · ${escapeText(t.subject)}</h2><p>${escapeText(t.category)} · ${escapeText(Market.status(t.status))}</p><p>${escapeText(t.message)}</p><p>Phản hồi: ${escapeText(t.staffReply || "Đang chờ xử lý")}</p>${Market.staff() ? `<button data-reply-ticket="${t.id}">Trả lời / đóng yêu cầu</button>` : ""}</article>`,
            )
            .join("") || "Chưa có yêu cầu.";
}
Market.run(loadTickets);
document.getElementById("supportForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    data.bookingId = data.bookingId ? Number(data.bookingId) : null;
    Market.run(async () => {
        await Market.post("/support-tickets", data);
        await loadTickets();
        Market.message("Đã gửi yêu cầu");
    });
});
document.getElementById("supportList").addEventListener("click", async (event) => {
    const button = event.target.closest("[data-reply-ticket]");
    if (!button) return;
    const data = await UI.form("Phản hồi yêu cầu hỗ trợ", [
        { name: "reply", label: "Nội dung phản hồi", type: "textarea", required: true },
        { name: "status", label: "Trạng thái sau khi gửi", type: "select", value: "Open", options: [["Open", "Vẫn mở, chờ khách trả lời"], ["Resolved", "Đã giải quyết"]] },
    ], { okText: "Gửi phản hồi" });
    if (!data) return;
    const reply = data.reply;
    const close = data.status === "Resolved";
    Market.run(async () => {
        await Market.put(`/support-tickets/${button.dataset.replyTicket}`, {
            reply,
            status: close ? "Resolved" : "Open",
        });
        await loadTickets();
    });
});
