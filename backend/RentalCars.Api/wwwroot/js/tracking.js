// Luồng: tải toàn bộ hành trình (route) → hỏi điểm mới mỗi 5 giây (live?sinceId) → vẽ vị trí, cảnh báo, vùng theo dõi.
// Quyền xem (khách thuê, chủ xe, nhân viên) và sửa vùng đều được kiểm tra lại ở TrackingService.
const trackingBookingId = Number(new URLSearchParams(location.search).get("bookingId"));
const POLL_MS = 5000;
const trackingMap = MapKit.create("trackingMap");
const layers = {
    route: L.polyline([], { color: "#0f4c81", weight: 4, opacity: 0.8 }).addTo(trackingMap),
    live: L.polyline([], { color: "#1ea896", weight: 4 }).addTo(trackingMap),
    replayPath: L.polyline([], { color: "#f4a261", weight: 5 }).addTo(trackingMap),
    replayMarker: null,
    markers: new Map(),
    geofence: null,
};
const trackingState = {
    lastPointId: 0,
    live: null,
    routePoints: [],
    replayIndex: 0,
    replayTimer: null,
    simTime: 0,
    picking: false,
    geofenceDirty: false,
    fitted: false,
};

function renderHeader(live) {
    const b = live.booking;
    document.getElementById("tripHeader").innerHTML = `<h2>#${b.id} · ${escapeText(b.car.brand)} ${escapeText(b.car.model)} · ${escapeText(b.car.licensePlate)}</h2>
        <p>${escapeText(Market.status(b.status))} · Khách: ${escapeText(b.customerName)} · ${Market.date(b.startDate)} → ${Market.date(b.endDate)}</p>
        <div class="market-actions"><a href="./trip.html?id=${b.id}">Chi tiết chuyến</a>${Market.staff() || Market.user()?.id === b.hostUserId ? '<a href="./fleet-map.html">Bản đồ tất cả xe</a>' : ""}</div>`;
}

function renderSessions(live) {
    const list = document.getElementById("sessionList");
    list.innerHTML =
        live.sessions
            .map(
                (s) => `<article class="alert-item"><strong>${escapeText(s.deviceLabel)}</strong> · ${escapeText(s.deviceRole)} ${MapKit.sessionBadge(s)}
                <p>Vị trí cuối: ${MapKit.ago(s.lastSeenAt)} · ${MapKit.speed(s.speedKmh)} · ${MapKit.km(s.distanceKm)}${s.accuracy != null ? ` · sai số ±${Math.round(s.accuracy)} m` : ""}</p>
                <p class="market-muted">Bắt đầu ${Market.date(s.startedAt)}${s.endedAt ? ` · Dừng ${Market.date(s.endedAt)} (${escapeText(s.stopReason)})` : ""}</p>
                ${s.status === "Active" && Market.staff() ? `<button type="button" data-stop-session="${s.id}">Dừng phiên</button>` : ""}</article>`,
            )
            .join("") || '<p class="market-muted">Chưa có điện thoại nào chia sẻ vị trí cho chuyến này.</p>';
    document.getElementById("shareLink").innerHTML = live.canShare
        ? `<div class="market-actions"><a href="./tracker.html?bookingId=${live.booking.id}">📱 Chia sẻ vị trí từ điện thoại này</a></div>`
        : "";
    const seen = new Set();
    for (const s of live.sessions) {
        if (s.latitude == null || s.longitude == null) continue;
        seen.add(s.id);
        const kind = MapKit.sessionKind(s);
        let marker = layers.markers.get(s.id);
        if (!marker) {
            marker = L.marker([s.latitude, s.longitude], { icon: MapKit.pin(kind) }).addTo(trackingMap);
            layers.markers.set(s.id, marker);
        }
        marker.setLatLng([s.latitude, s.longitude]).setIcon(MapKit.pin(kind));
        marker.bindPopup(
            `<strong>${escapeText(live.booking.car.licensePlate)}</strong><br>${escapeText(s.deviceLabel)}<br>${MapKit.ago(s.lastPointAt)} · ${MapKit.speed(s.speedKmh)}`,
        );
    }
    for (const [id, marker] of layers.markers)
        if (!seen.has(id)) {
            marker.remove();
            layers.markers.delete(id);
        }
}

function renderAlerts(live) {
    document.getElementById("alertList").innerHTML =
        live.alerts
            .map(
                (a) => `<div class="alert-item alert-item--${escapeText(a.kind)} ${a.acknowledgedAt ? "is-acknowledged" : ""}">
                <strong>${escapeText(MapKit.alertLabel(a.kind))}</strong> · <small>${Market.date(a.createdAt)}</small><p>${escapeText(a.message)}</p>
                <div class="market-actions">${a.latitude != null ? `<button type="button" data-focus="${a.latitude},${a.longitude}">Xem trên bản đồ</button>` : ""}
                ${live.canAcknowledge && !a.acknowledgedAt ? `<button type="button" data-ack="${a.id}">Đã xử lý</button>` : ""}</div></div>`,
            )
            .join("") || '<p class="market-muted">Không có cảnh báo.</p>';
}

function drawGeofence(geofence) {
    if (layers.geofence) layers.geofence.remove();
    layers.geofence = null;
    if (!geofence) return;
    layers.geofence = L.circle([geofence.centerLatitude, geofence.centerLongitude], {
        radius: geofence.radiusKm * 1000,
        color: geofence.isEnabled ? "#d62828" : "#94a3b8",
        weight: 2,
        fillOpacity: 0.05,
        dashArray: "6 6",
    }).addTo(trackingMap);
}

function renderGeofence(live) {
    if (!trackingState.picking && !trackingState.geofenceDirty) drawGeofence(live.geofence);
    const panel = document.getElementById("geofencePanel");
    panel.hidden = !live.canEditGeofence;
    if (!live.canEditGeofence || trackingState.geofenceDirty) return;
    const form = document.getElementById("geofenceForm");
    const g = live.geofence;
    const fallback = live.sessions.find((s) => s.latitude != null);
    form.lat.value = g ? g.centerLatitude : fallback?.latitude ?? "";
    form.lng.value = g ? g.centerLongitude : fallback?.longitude ?? "";
    form.radiusKm.value = g ? g.radiusKm : 50;
    form.enabled.checked = g ? g.isEnabled : true;
}

function renderStats(route) {
    const s = route.summary;
    const odo = route.odometer;
    let odometerText = "Chưa có biên bản nhận/trả xe để so sánh với đồng hồ km.";
    if (odo.distanceKm != null)
        odometerText = `Đồng hồ km: ${odo.handover} → ${odo.returned} = <strong>${MapKit.km(odo.distanceKm)}</strong>. GPS ghi nhận ${odo.gpsCoveragePercent ?? "—"}% quãng đường theo đồng hồ (chênh lệch lớn có thể do mất sóng hoặc tắt chia sẻ).`;
    else if (odo.handover != null) odometerText = `Đồng hồ km lúc nhận xe: ${odo.handover}. Chưa có biên bản trả xe.`;
    document.getElementById("routeStats").innerHTML = `<div class="stat-cards">
        <div class="stat-card"><small>Quãng đường GPS</small><strong>${MapKit.km(s.distanceKm)}</strong></div>
        <div class="stat-card"><small>Thời gian có dữ liệu</small><strong>${MapKit.minutes(s.durationMinutes)}</strong></div>
        <div class="stat-card"><small>Thời gian di chuyển</small><strong>${MapKit.minutes(s.movingMinutes)}</strong></div>
        <div class="stat-card"><small>Tốc độ TB khi chạy</small><strong>${MapKit.speed(s.averageMovingSpeedKmh)}</strong></div>
        <div class="stat-card"><small>Tốc độ cao nhất</small><strong>${MapKit.speed(s.maxSpeedKmh)}</strong></div>
        <div class="stat-card"><small>Số điểm GPS</small><strong>${s.pointCount.toLocaleString("vi-VN")}</strong></div></div>
        <p>${odometerText}</p>
        ${s.perDay.length ? `<div class="market-table"><table><thead><tr><th>Ngày</th><th>Quãng đường</th></tr></thead><tbody>${s.perDay.map((d) => `<tr><td>${escapeText(d.date)}</td><td>${MapKit.km(d.distanceKm)}</td></tr>`).join("")}</tbody></table></div>` : ""}
        <p class="market-muted">Ước tính từ GPS điện thoại sau khi lọc điểm sai số > 100 m, dao động khi đứng yên và bước nhảy bất thường.${route.truncated ? " Dữ liệu quá lớn, chỉ tính 200.000 điểm đầu của khoảng đã chọn." : ""}</p>`;
}

async function loadRoute(from = "", to = "") {
    const query = new URLSearchParams();
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    const route = await Market.api(`/tracking/bookings/${trackingBookingId}/route?${query}`);
    stopReplay();
    trackingState.routePoints = route.points;
    layers.route.setLatLngs(route.points.map((p) => [p.lat, p.lng]));
    layers.replayPath.setLatLngs([]);
    if (!from && !to) {
        trackingState.lastPointId = Math.max(trackingState.lastPointId, route.maxPointId);
        layers.live.setLatLngs([]);
    }
    renderStats(route);
    const slider = document.getElementById("replaySlider");
    slider.max = Math.max(0, route.points.length - 1);
    slider.value = 0;
    trackingState.replayIndex = 0;
    document.getElementById("replayInfo").textContent = route.points.length
        ? `${route.points.length.toLocaleString("vi-VN")} điểm từ ${Market.date(route.points[0].at)} đến ${Market.date(route.points[route.points.length - 1].at)}`
        : "Không có điểm GPS trong khoảng đã chọn.";
    if (route.points.length) {
        trackingMap.fitBounds(layers.route.getBounds(), { padding: [30, 30], maxZoom: 16 });
        trackingState.fitted = true;
    }
}

async function poll() {
    let more = true;
    while (more) {
        const live = await Market.api(`/tracking/bookings/${trackingBookingId}/live?sinceId=${trackingState.lastPointId}`);
        trackingState.live = live;
        for (const p of live.points) layers.live.addLatLng([p.lat, p.lng]);
        if (live.points.length) trackingState.lastPointId = live.points[live.points.length - 1].id;
        more = live.hasMore;
    }
    const live = trackingState.live;
    renderHeader(live);
    renderSessions(live);
    renderAlerts(live);
    renderGeofence(live);
    if (!trackingState.fitted) {
        const active = live.sessions.find((s) => s.latitude != null);
        if (active) trackingMap.setView([active.latitude, active.longitude], 14);
        else if (live.geofence) trackingMap.setView([live.geofence.centerLatitude, live.geofence.centerLongitude], 10);
        trackingState.fitted = Boolean(active || live.geofence);
    }
}

function showReplay(index) {
    const points = trackingState.routePoints;
    if (!points.length) return;
    const p = points[index];
    trackingState.replayIndex = index;
    if (!layers.replayMarker) layers.replayMarker = L.marker([p.lat, p.lng], { icon: MapKit.pin("replay"), zIndexOffset: 1000 }).addTo(trackingMap);
    layers.replayMarker.setLatLng([p.lat, p.lng]);
    layers.replayPath.setLatLngs(points.slice(0, index + 1).map((x) => [x.lat, x.lng]));
    document.getElementById("replaySlider").value = index;
    document.getElementById("replayInfo").textContent = `Điểm ${index + 1}/${points.length} · ${Market.date(p.at)} · ${MapKit.speed(p.speedKmh)}${p.accuracy != null ? ` · ±${Math.round(p.accuracy)} m` : ""}`;
}

function stopReplay() {
    clearInterval(trackingState.replayTimer);
    trackingState.replayTimer = null;
    document.getElementById("replayPlay").textContent = "▶ Phát";
}

function startReplay() {
    const points = trackingState.routePoints;
    if (points.length < 2) return Market.message("Chưa đủ điểm để phát lại hành trình.", true);
    if (trackingState.replayIndex >= points.length - 1) trackingState.replayIndex = 0;
    trackingState.simTime = new Date(points[trackingState.replayIndex].at).getTime();
    document.getElementById("replayPlay").textContent = "⏸ Tạm dừng";
    trackingState.replayTimer = setInterval(() => {
        const speed = Number(document.getElementById("replaySpeed").value);
        trackingState.simTime += speed * 200;
        let index = trackingState.replayIndex;
        const next = points[index + 1];
        if (!next) return stopReplay();
        // Bỏ qua quãng mất sóng dài để không phải chờ.
        if (new Date(next.at).getTime() - trackingState.simTime > 600000) trackingState.simTime = new Date(next.at).getTime();
        while (index < points.length - 1 && new Date(points[index + 1].at).getTime() <= trackingState.simTime) index++;
        showReplay(index);
        if (index >= points.length - 1) stopReplay();
    }, 200);
}

document.getElementById("replayPlay").addEventListener("click", () =>
    trackingState.replayTimer ? stopReplay() : startReplay(),
);
document.getElementById("replaySlider").addEventListener("input", (event) => {
    stopReplay();
    showReplay(Number(event.target.value));
});
document.getElementById("replayForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    Market.run(() => loadRoute(MapKit.vnInputToIso(form.from.value), MapKit.vnInputToIso(form.to.value)));
});
document.getElementById("replayAll").addEventListener("click", () => {
    const form = document.getElementById("replayForm");
    form.from.value = "";
    form.to.value = "";
    Market.run(() => loadRoute());
});

document.getElementById("pickCenter").addEventListener("click", () => {
    trackingState.picking = true;
    trackingState.geofenceDirty = true;
    document.getElementById("trackingMap").classList.add("is-picking");
    Market.message("Chạm vào bản đồ để chọn tâm vùng theo dõi.");
});
trackingMap.on("click", (event) => {
    if (!trackingState.picking) return;
    const form = document.getElementById("geofenceForm");
    form.lat.value = event.latlng.lat.toFixed(6);
    form.lng.value = event.latlng.lng.toFixed(6);
    trackingState.picking = false;
    document.getElementById("trackingMap").classList.remove("is-picking");
    drawGeofence({
        centerLatitude: event.latlng.lat,
        centerLongitude: event.latlng.lng,
        radiusKm: Number(form.radiusKm.value || 50),
        isEnabled: form.enabled.checked,
    });
    Market.message("Đã chọn tâm. Kiểm tra bán kính rồi bấm Lưu vùng.");
});
document.getElementById("geofenceForm").addEventListener("input", () => (trackingState.geofenceDirty = true));
document.getElementById("geofenceForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    Market.run(async () => {
        await Market.put(`/tracking/cars/${trackingState.live.booking.carId}/geofence`, {
            centerLatitude: Number(form.lat.value),
            centerLongitude: Number(form.lng.value),
            radiusKm: Number(form.radiusKm.value),
            isEnabled: form.enabled.checked,
        });
        trackingState.geofenceDirty = false;
        Market.message("Đã lưu vùng theo dõi. Áp dụng cho các điểm GPS tiếp theo.");
        await poll();
    });
});

document.addEventListener("click", (event) => {
    const ack = event.target.closest("[data-ack]");
    const focus = event.target.closest("[data-focus]");
    const stop = event.target.closest("[data-stop-session]");
    if (ack)
        Market.run(async () => {
            await Market.post(`/tracking/alerts/${ack.dataset.ack}/ack`);
            await poll();
        });
    if (focus) trackingMap.setView(focus.dataset.focus.split(",").map(Number), 15);
    if (stop)
        Market.run(async () => {
            if (!(await UI.confirm("Thiết bị sẽ ngừng gửi vị trí cho chuyến này.", { title: "Dừng phiên chia sẻ", okText: "Dừng phiên", danger: true }))) return;
            await Market.post(`/tracking/sessions/${stop.dataset.stopSession}/stop`, { reason: "Nhân viên dừng phiên" });
            await poll();
        });
});

Market.run(async () => {
    if (!trackingBookingId) throw new Error("Thiếu mã chuyến");
    await loadRoute();
    await poll();
    setInterval(() => {
        if (!document.hidden) poll().catch((error) => Market.message(error.message, true));
    }, POLL_MS);
});
