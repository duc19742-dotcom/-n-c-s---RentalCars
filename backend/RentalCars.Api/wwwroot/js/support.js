// Trang hỗ trợ: khách và chủ xe gửi yêu cầu, xem câu trả lời; nhân viên trả lời tại chỗ.
const SUPPORT_KIND = { Support: "Hỏi đáp", Dispute: "Khiếu nại", Privacy: "Dữ liệu cá nhân" };
const supportForm = document.getElementById("supportForm");
const supportList = document.getElementById("supportList");
const isStaff = Market.staff();

function ticketState(ticket) {
    if (ticket.status === "Resolved") return ["Đã giải quyết", "done"];
    if (ticket.staffReply) return ["Đã trả lời", "live"];
    return [isStaff ? "Cần trả lời" : "Chờ trả lời", isStaff ? "act" : "wait"];
}
function ticketCard(ticket) {
    const [label, tone] = ticketState(ticket);
    const meta = [SUPPORT_KIND[ticket.category] || "", isStaff ? [ticket.senderName, ticket.senderPhone].filter(Boolean).join(", ") : "", Market.date(ticket.createdAt)].filter(Boolean).map(escapeText);
    if (ticket.bookingId) meta.push(`<a href="./trip.html?id=${Number(ticket.bookingId)}">Chuyến #${Number(ticket.bookingId)}</a>`);
    return `<article class="ticket">
        <header><h2>${escapeText(ticket.subject)}</h2><span class="trip-chip trip-chip--${tone}">${label}</span></header>
        <p class="ticket-meta">${meta.join(" · ")}</p>
        <p class="ticket-text">${escapeText(ticket.message)}</p>
        ${ticket.staffReply ? `<div class="ticket-reply"><strong>${isStaff ? "Đã trả lời" : "Rental Cars trả lời"}${ticket.repliedAt ? ` · ${escapeText(Market.date(ticket.repliedAt))}` : ""}</strong><p class="ticket-text">${escapeText(ticket.staffReply)}</p></div>` : ""}
        ${isStaff ? `<div class="button-row"><button type="button"${ticket.staffReply ? ' class="secondary"' : ""} data-reply-ticket="${Number(ticket.id)}">${ticket.staffReply ? "Trả lời lại" : "Trả lời"}</button></div>` : ""}
    </article>`;
}
async function loadTickets() {
    const tickets = await Market.api("/support-tickets");
    const title = isStaff ? "" : '<h2 class="ticket-title">Yêu cầu của bạn</h2>';
    if (tickets.length) supportList.innerHTML = `${title}<div class="market-panel">${tickets.map(ticketCard).join("")}</div>`;
    else supportList.innerHTML = isStaff ? '<div class="empty-state">Chưa có yêu cầu nào.</div>' : "";
}
// Khách chọn chuyến theo tên xe thay vì phải nhớ mã số.
async function fillTrips() {
    const [asCustomer, asHost] = await Promise.all([Market.api("/rental-bookings"), Market.api("/rental-bookings?asHost=true").catch(() => [])]);
    const trips = new Map([...asCustomer, ...asHost].map((trip) => [trip.id, trip]));
    const select = supportForm.elements.bookingId;
    for (const trip of [...trips.values()].sort((a, b) => b.id - a.id)) {
        const car = trip.car ? `${trip.car.brand} ${trip.car.model}` : `Xe #${trip.carId}`;
        select.add(new Option(`#${trip.id} · ${car} · ${Market.date(trip.startDate)}`, trip.id));
    }
    const wanted = new URLSearchParams(location.search).get("bookingId");
    if (wanted && trips.has(Number(wanted))) select.value = wanted;
}
Market.run(async () => {
    if (isStaff) document.getElementById("supportLead").textContent = "Yêu cầu chưa trả lời nằm trên cùng. Người gửi nhận thông báo khi bạn trả lời.";
    else {
        supportForm.hidden = false;
        await fillTrips();
    }
    await loadTickets();
});
supportForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(supportForm));
    data.bookingId = data.bookingId ? Number(data.bookingId) : null;
    if (data.category === "Dispute" && !data.bookingId) return Market.message("Hãy chọn chuyến bạn muốn khiếu nại.", true);
    Market.run(async () => {
        await Market.post("/support-tickets", data);
        supportForm.reset();
        await loadTickets();
        Market.message("Đã gửi. Chúng tôi sẽ trả lời ngay trên trang này.");
    });
});
supportList.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-reply-ticket]");
    if (!button) return;
    const data = await UI.form("Trả lời yêu cầu", [
        { name: "reply", label: "Nội dung trả lời", type: "textarea", required: true },
        { name: "status", label: "Sau khi gửi", type: "select", value: "Open", options: [["Open", "Vẫn mở, chờ người gửi phản hồi"], ["Resolved", "Đóng, đã giải quyết xong"]] },
    ], { okText: "Gửi trả lời" });
    if (!data) return;
    Market.run(async () => {
        await Market.put(`/support-tickets/${button.dataset.replyTicket}/reply`, data);
        await loadTickets();
        Market.message("Đã gửi trả lời.");
    });
});
