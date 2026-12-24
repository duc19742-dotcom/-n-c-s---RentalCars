// Tin nhắn giữa khách và chủ xe trong từng chuyến. Khung chỉ dựng một lần để không mất chữ đang gõ
// khi trang chuyến tải lại; tin mới được hỏi thêm theo mã tin cuối cùng.
const TripChat = (() => {
    const EVERY = 10000;
    let box, bookingId, role, lastId, busy;

    const ROLE = { customer: "Khách thuê", host: "Chủ xe", staff: "Nhân viên sàn" };
    const list = () => box.querySelector(".chat-list");
    const panel = () => box.querySelector("details");

    function bubble(message) {
        const who = message.mine ? "Bạn" : ROLE[message.from] || "";
        return `<li class="chat-item${message.mine ? " is-mine" : ""}" data-message="${Number(message.id)}">
            <p>${escapeText(message.body)}</p><small>${who} · ${Market.date(message.createdAt)}</small></li>`;
    }

    function add(items) {
        const fresh = items.filter((item) => !list().querySelector(`[data-message="${Number(item.id)}"]`));
        if (!fresh.length) return;
        list().querySelector(".chat-empty")?.remove();
        list().insertAdjacentHTML("beforeend", fresh.map(bubble).join(""));
        lastId = Math.max(lastId, ...fresh.map((item) => Number(item.id)));
        list().scrollTop = list().scrollHeight;
    }

    async function refresh() {
        if (busy || !panel()?.open || document.hidden) return;
        busy = true;
        try {
            const data = await Market.api(`/rental-bookings/${bookingId}/messages?afterId=${lastId}`, { soft: true });
            add(data.items);
            if (!list().children.length) list().innerHTML = '<li class="chat-empty">Chưa có tin nhắn nào.</li>';
            box.querySelector(".chat-form").hidden = !data.canSend;
            box.querySelector(".chat-note").textContent = !data.canSend
                ? "Chuyến đã đóng nên không nhắn thêm được."
                : data.contactVisible
                  ? ""
                  : "Số điện thoại và email trong tin nhắn được ẩn cho tới khi chuyến được xác nhận.";
            meta(0);
        } catch {
            /* Mất mạng tạm thời: lần hỏi sau sẽ lấy bù, không chặn trang chuyến. */
        } finally {
            busy = false;
        }
    }

    function meta(unread) {
        const text = box.querySelector(".trip-row-meta");
        text.textContent = unread ? `${unread} tin chưa đọc` : "Hẹn giờ giao nhận, hỏi về xe";
        panel().classList.toggle("needs-you", unread > 0);
    }

    // Gọi sau mỗi lần tải chuyến: lần đầu dựng khung, các lần sau chỉ cập nhật số tin chưa đọc.
    function mount(element, booking, viewer) {
        const first = !box;
        box = element;
        if (first) {
            bookingId = booking.id;
            role = viewer;
            lastId = 0;
            const title = role === "customer" ? `Nhắn tin với ${escapeText(booking.host?.name || "chủ xe")}` : role === "host" ? `Nhắn tin với ${escapeText(booking.customer?.fullName || "khách")}` : "Tin nhắn của khách và chủ xe";
            box.innerHTML = `<details class="trip-row trip-chat" id="tin-nhan"><summary><span class="trip-row-title">${title}</span><span class="trip-row-meta"></span></summary>
                <div class="trip-row-body"><ol class="chat-list" aria-label="Các tin nhắn" aria-live="polite" tabindex="0"></ol>
                <p class="chat-note"></p>
                <form class="chat-form"><textarea name="body" rows="1" maxlength="1000" required placeholder="Nhập tin nhắn…" aria-label="Nội dung tin nhắn"></textarea><button>Gửi</button></form></div></details>`;
            const form = box.querySelector(".chat-form");
            panel().addEventListener("toggle", refresh);
            form.addEventListener("submit", (event) => {
                event.preventDefault();
                send(form);
            });
            // Enter để gửi, Shift + Enter xuống dòng (điện thoại vẫn dùng nút Gửi).
            form.elements.body.addEventListener("keydown", (event) => {
                if (event.key !== "Enter" || event.shiftKey || event.isComposing || window.matchMedia?.("(pointer: coarse)").matches) return;
                event.preventDefault();
                form.requestSubmit();
            });
            setInterval(refresh, EVERY);
        }
        unread(booking.unreadMessages);
        if (first && (location.hash === "#tin-nhan" || Number(booking.unreadMessages) > 0)) panel().open = true;
        if (first && location.hash === "#tin-nhan") setTimeout(() => panel().scrollIntoView({ block: "center" }), 300);
    }

    // Khung đang đóng thì báo số tin mới ngay trên tiêu đề; đang mở thì coi như đã đọc.
    function unread(count) {
        meta(panel().open ? 0 : Number(count) || 0);
    }

    async function send(form) {
        const input = form.elements.body;
        const text = input.value.trim();
        if (!text) return;
        const button = form.querySelector("button");
        button.disabled = true;
        try {
            const message = await Market.post(`/rental-bookings/${bookingId}/messages`, { body: text });
            input.value = "";
            add([message]);
        } catch (error) {
            UI.toast(error.message, "error");
        } finally {
            button.disabled = false;
            input.focus();
        }
    }

    return { mount, refresh, unread, bubble };
})();
