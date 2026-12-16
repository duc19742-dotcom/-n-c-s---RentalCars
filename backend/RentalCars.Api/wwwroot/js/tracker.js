// Điện thoại trên xe: watchPosition → hàng đợi (lưu localStorage khi mất mạng) → gửi lô mỗi SendIntervalSeconds.
// Khi xe đứng yên, gửi lại điểm cuối cùng (cùng thời điểm đo, server bỏ trùng) làm nhịp "còn kết nối".
const trackerBookingId = Number(new URLSearchParams(location.search).get("bookingId"));
const queueKey = `tracker-queue:${trackerBookingId}`;
const sessionKey = `tracker-session:${trackerBookingId}`;
const MAX_QUEUE = 5000;
const tracker = {
    sessionId: Number(localStorage.getItem(sessionKey)) || 0,
    watchId: null,
    sendTimer: null,
    intervalSeconds: 15,
    maxBatch: 100,
    lastFix: null,
    lastSentAt: null,
    lastResult: null,
    lastError: "",
    sending: false,
    wakeLock: null,
    canShare: false,
    queue: readQueue(),
};

function readQueue() {
    try {
        return JSON.parse(localStorage.getItem(queueKey) || "[]");
    } catch {
        return [];
    }
}
function saveQueue() {
    tracker.queue = tracker.queue.slice(-MAX_QUEUE);
    localStorage.setItem(queueKey, JSON.stringify(tracker.queue));
}

function renderStatus() {
    const fix = tracker.lastFix;
    const r = tracker.lastResult;
    document.getElementById("trackerStatus").innerHTML = tracker.watchId == null
        ? '<p class="market-muted">Chưa chia sẻ vị trí.</p>'
        : `<p>🟢 Đang chia sẻ · phiên #${tracker.sessionId}</p>
           <p>Vị trí đo lúc: <strong>${fix ? new Date(fix.recordedAt).toLocaleTimeString("vi-VN") : "đang chờ GPS…"}</strong>${fix?.accuracy != null ? ` · sai số ±${Math.round(fix.accuracy)} m` : ""}</p>
           <p>Tốc độ: ${fix?.speed != null ? Math.round(fix.speed * 3.6) + " km/h" : "—"} · Gửi lần cuối: ${tracker.lastSentAt ? tracker.lastSentAt.toLocaleTimeString("vi-VN") : "—"}</p>
           <p>Quãng đường đã ghi: <strong>${r ? Number(r.distanceKm).toLocaleString("vi-VN") + " km" : "—"}</strong>${r?.outOfZone ? ' · <span class="gps-badge gps-badge--danger">Ngoài vùng theo dõi</span>' : ""}</p>
           <p>${tracker.queue.length ? `⏳ ${tracker.queue.length} điểm chờ gửi` : "Không có điểm chờ gửi"}${tracker.lastError ? ` · <span class="gps-badge gps-badge--warning">${escapeText(tracker.lastError)}</span>` : ""}</p>`;
    document.getElementById("trackerForm").hidden = !tracker.canShare || tracker.watchId != null;
    document.getElementById("trackerStop").hidden = tracker.watchId == null;
}

function onPosition(position) {
    const c = position.coords;
    const point = {
        latitude: c.latitude,
        longitude: c.longitude,
        accuracy: c.accuracy ?? null,
        speed: c.speed != null && c.speed >= 0 ? c.speed : null,
        heading: c.heading != null && !Number.isNaN(c.heading) ? c.heading : null,
        recordedAt: new Date(position.timestamp).toISOString(),
    };
    // Không ghi dày hơn 5 giây/điểm để tiết kiệm pin và dữ liệu.
    const last = tracker.queue[tracker.queue.length - 1] || tracker.lastFix;
    tracker.lastFix = point;
    if (!last || new Date(point.recordedAt) - new Date(last.recordedAt) >= 5000) {
        tracker.queue.push(point);
        saveQueue();
    }
    renderStatus();
}

function onPositionError(error) {
    tracker.lastError =
        { 1: "Chưa cho phép truy cập vị trí", 2: "Không xác định được vị trí", 3: "GPS phản hồi chậm" }[error.code] ||
        error.message;
    renderStatus();
}

async function flush() {
    if (tracker.sending || !tracker.sessionId) return;
    tracker.sending = true;
    try {
        // Không có điểm mới (xe đứng yên): gửi lại điểm cuối làm nhịp kết nối.
        if (!tracker.queue.length && tracker.lastFix) tracker.queue.push(tracker.lastFix);
        while (tracker.queue.length) {
            const batch = tracker.queue.slice(0, tracker.maxBatch);
            tracker.lastResult = await Market.post(`/tracking/sessions/${tracker.sessionId}/points`, { points: batch });
            tracker.queue.splice(0, batch.length);
            saveQueue();
            tracker.lastSentAt = new Date();
            tracker.lastError = "";
        }
    } catch (error) {
        tracker.lastError = navigator.onLine ? error.message : "Mất mạng, sẽ gửi bù";
        if (/đã dừng|không còn diễn ra|thiết bị khác|Không tìm thấy phiên/.test(error.message)) stopLocal(error.message);
    } finally {
        tracker.sending = false;
        renderStatus();
    }
}

async function keepScreenOn() {
    try {
        if ("wakeLock" in navigator && document.visibilityState === "visible" && tracker.watchId != null)
            tracker.wakeLock = await navigator.wakeLock.request("screen");
    } catch {
        /* Trình duyệt không hỗ trợ hoặc từ chối; vẫn chia sẻ khi trang mở. */
    }
}

function startLocal() {
    if (tracker.watchId != null) return;
    tracker.watchId = navigator.geolocation.watchPosition(onPosition, onPositionError, {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 30000,
    });
    tracker.sendTimer = setInterval(flush, tracker.intervalSeconds * 1000);
    keepScreenOn();
    renderStatus();
}

function stopLocal(reason = "") {
    if (tracker.watchId != null) navigator.geolocation.clearWatch(tracker.watchId);
    clearInterval(tracker.sendTimer);
    tracker.watchId = null;
    tracker.wakeLock?.release?.();
    tracker.wakeLock = null;
    localStorage.removeItem(sessionKey);
    if (reason) Market.message(reason, true);
    renderStatus();
}

async function startSharing(form) {
    if (!window.isSecureContext) throw new Error("Trình duyệt chỉ cho lấy vị trí trên HTTPS (hoặc localhost).");
    if (!("geolocation" in navigator)) throw new Error("Thiết bị không hỗ trợ định vị.");
    const result = await Market.post(`/tracking/bookings/${trackerBookingId}/sessions`, {
        consent: form.consent.checked,
        deviceLabel: form.deviceLabel.value,
    });
    tracker.sessionId = result.sessionId;
    tracker.intervalSeconds = result.sendIntervalSeconds || 15;
    tracker.maxBatch = result.maxPointsPerRequest || 100;
    localStorage.setItem(sessionKey, String(result.sessionId));
    Market.message(`Đang chia sẻ vị trí cho ${result.car}.`);
    startLocal();
}

async function loadTrip() {
    if (!trackerBookingId) throw new Error("Thiếu mã chuyến");
    const live = await Market.api(`/tracking/bookings/${trackerBookingId}/live?sinceId=${Number.MAX_SAFE_INTEGER}`);
    const b = live.booking;
    document.getElementById("trackerTrip").innerHTML = `<h2>#${b.id} · ${escapeText(b.car.brand)} ${escapeText(b.car.model)} · ${escapeText(b.car.licensePlate)}</h2>
        <p>${escapeText(Market.status(b.status))} · ${Market.date(b.startDate)} → ${Market.date(b.endDate)}</p>
        <div class="market-actions"><a href="./tracking.html?bookingId=${b.id}">Xem bản đồ chuyến</a><a href="./trip.html?id=${b.id}">Chi tiết chuyến</a></div>`;
    tracker.canShare = live.canShare;
    if (!live.canShare) {
        stopLocal();
        Market.message("Chỉ khách thuê hoặc chủ xe chia sẻ được vị trí, và chỉ khi chuyến đang diễn ra.", true);
        return;
    }
    // Mở lại trang khi phiên còn hoạt động: tiếp tục gửi luôn (người dùng đã đồng ý trước đó).
    const mine = live.sessions.find((s) => s.id === tracker.sessionId && s.status === "Active");
    if (mine) startLocal();
    else localStorage.removeItem(sessionKey);
    renderStatus();
}

document.getElementById("trackerForm").addEventListener("submit", (event) => {
    event.preventDefault();
    Market.run(() => startSharing(event.target));
});
document.getElementById("trackerStop").addEventListener("click", () =>
    Market.run(async () => {
        const reason = await UI.prompt("Lý do dừng chia sẻ", { title: "Dừng chia sẻ vị trí", multiline: true, required: false, danger: true, okText: "Dừng chia sẻ" });
        if (reason === null) return;
        await flush();
        await Market.post(`/tracking/sessions/${tracker.sessionId}/stop`, { reason });
        stopLocal();
        Market.message("Đã dừng chia sẻ vị trí.");
    }),
);
document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && tracker.watchId != null) {
        keepScreenOn();
        flush();
    }
});
window.addEventListener("online", flush);
Market.run(loadTrip);
