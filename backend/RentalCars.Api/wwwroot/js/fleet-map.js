// Chủ xe thấy xe của mình, nhân viên thấy toàn sàn (lọc tại TrackingService.FleetAsync). Làm mới mỗi 10 giây.
const fleetMap = MapKit.create("fleetMap");
const fleet = { data: null, markers: new Map(), circles: L.layerGroup().addTo(fleetMap), editingCar: null, preview: null, fitted: false };

function vehicleKind(v) {
    if (v.isOutOfZone) return "danger";
    if (v.isConnectionLost) return "warning";
    return "ok";
}

function renderFleet() {
    const d = fleet.data;
    const lost = d.vehicles.filter((v) => v.isConnectionLost).length;
    const out = d.vehicles.filter((v) => v.isOutOfZone).length;
    document.getElementById("fleetStats").innerHTML = `
        <div class="stat-card"><small>Xe đang chia sẻ</small><strong>${d.vehicles.length}</strong></div>
        <div class="stat-card"><small>Ngoài vùng</small><strong>${out}</strong></div>
        <div class="stat-card"><small>Mất kết nối (&gt; ${d.settings.connectionLostMinutes} phút)</small><strong>${lost}</strong></div>
        <div class="stat-card"><small>Cảnh báo chưa xử lý</small><strong>${d.alerts.length}</strong></div>`;
    const seen = new Set();
    for (const v of d.vehicles) {
        if (v.latitude == null) continue;
        seen.add(v.sessionId);
        let marker = fleet.markers.get(v.sessionId);
        if (!marker) {
            marker = L.marker([v.latitude, v.longitude]).addTo(fleetMap);
            fleet.markers.set(v.sessionId, marker);
        }
        marker.setLatLng([v.latitude, v.longitude]).setIcon(MapKit.pin(vehicleKind(v)));
        marker.bindPopup(
            `<strong>${escapeText(v.licensePlate)}</strong> · ${escapeText(v.car)}<br>Chuyến #${v.bookingId} · ${escapeText(v.customerName)}<br>${MapKit.ago(v.lastSeenAt)} · ${MapKit.speed(v.speedKmh)}<br><a href="./tracking.html?bookingId=${v.bookingId}">Xem hành trình</a>`,
        );
    }
    for (const [id, marker] of fleet.markers)
        if (!seen.has(id)) {
            marker.remove();
            fleet.markers.delete(id);
        }
    if (!fleet.fitted && fleet.markers.size) {
        fleetMap.fitBounds(L.featureGroup([...fleet.markers.values()]).getBounds(), { padding: [40, 40], maxZoom: 14 });
        fleet.fitted = true;
    }
    document.getElementById("fleetVehicles").innerHTML = d.vehicles.length
        ? `<table><thead><tr><th>Xe</th><th>Chuyến</th><th>Thiết bị</th><th>Tín hiệu</th><th>Tốc độ</th><th>Quãng đường</th><th>Trạng thái</th><th></th></tr></thead><tbody>${d.vehicles
              .map(
                  (v) => `<tr><td><strong>${escapeText(v.licensePlate)}</strong><br><small>${escapeText(v.car)}</small></td><td>#${v.bookingId}<br><small>${escapeText(v.customerName)}</small></td>
                  <td>${escapeText(v.deviceLabel)}</td><td>${MapKit.ago(v.lastSeenAt)}</td><td>${MapKit.speed(v.speedKmh)}</td><td>${MapKit.km(v.distanceKm)}</td>
                  <td>${MapKit.sessionBadge({ status: "Active", isOutOfZone: v.isOutOfZone, isConnectionLost: v.isConnectionLost })}</td>
                  <td>${v.latitude != null ? `<button type="button" data-focus="${v.latitude},${v.longitude}">Xem</button>` : ""} <a href="./tracking.html?bookingId=${v.bookingId}">Hành trình</a></td></tr>`,
              )
              .join("")}</tbody></table>`
        : '<p class="market-muted">Chưa có xe nào đang chia sẻ vị trí. Khách thuê hoặc chủ xe bật chia sẻ từ trang chi tiết chuyến khi chuyến đang diễn ra.</p>';
    document.getElementById("fleetAlerts").innerHTML =
        d.alerts
            .map(
                (a) => `<div class="alert-item alert-item--${escapeText(a.kind)}"><strong>${escapeText(MapKit.alertLabel(a.kind))}</strong> · chuyến #${a.bookingId} · <small>${Market.date(a.createdAt)}</small>
                <p>${escapeText(a.message)}</p><div class="market-actions">${a.latitude != null ? `<button type="button" data-focus="${a.latitude},${a.longitude}">Xem</button>` : ""}<a href="./tracking.html?bookingId=${a.bookingId}">Hành trình</a><button type="button" data-ack="${a.id}">Đã xử lý</button></div></div>`,
            )
            .join("") || '<p class="market-muted">Không có cảnh báo chưa xử lý.</p>';
    fleet.circles.clearLayers();
    for (const c of d.cars)
        if (c.geofence)
            L.circle([c.geofence.centerLatitude, c.geofence.centerLongitude], {
                radius: c.geofence.radiusKm * 1000,
                color: c.geofence.isEnabled ? "#d62828" : "#94a3b8",
                weight: 1,
                fillOpacity: 0.03,
                dashArray: "4 6",
            })
                .bindTooltip(`${escapeText(c.licensePlate)} · ${c.geofence.radiusKm} km`)
                .addTo(fleet.circles);
    document.getElementById("fleetCars").innerHTML = d.cars.length
        ? `<table><thead><tr><th>Xe</th><th>Thành phố</th><th>Vùng theo dõi</th><th></th></tr></thead><tbody>${d.cars
              .map(
                  (c) => `<tr><td><strong>${escapeText(c.licensePlate)}</strong> · ${escapeText(c.name)}</td><td>${escapeText(c.city)}</td>
                  <td>${c.geofence ? `${c.geofence.isEnabled ? "Bật" : "Tắt"} · bán kính ${c.geofence.radiusKm} km` : '<span class="market-muted">Chưa đặt</span>'}</td>
                  <td><button type="button" data-edit-car="${c.id}">Đặt vùng</button></td></tr>`,
              )
              .join("")}</tbody></table>`
        : '<p class="market-muted">Chưa có xe nào.</p>';
}

async function loadFleet() {
    fleet.data = await Market.api("/tracking/fleet");
    renderFleet();
}

function editCar(carId) {
    const car = fleet.data.cars.find((c) => c.id === carId);
    if (!car) return;
    fleet.editingCar = car;
    const form = document.getElementById("fleetGeofenceForm");
    form.hidden = false;
    document.getElementById("fleetGeofenceTitle").textContent = `Vùng theo dõi: ${car.licensePlate} · ${car.name}`;
    const center = car.geofence
        ? [car.geofence.centerLatitude, car.geofence.centerLongitude]
        : [fleetMap.getCenter().lat, fleetMap.getCenter().lng];
    form.lat.value = center[0].toFixed(6);
    form.lng.value = center[1].toFixed(6);
    form.radiusKm.value = car.geofence?.radiusKm ?? fleet.data.settings.defaultGeofenceRadiusKm;
    form.enabled.checked = car.geofence?.isEnabled ?? true;
    document.getElementById("fleetMap").classList.add("is-picking");
    previewGeofence();
    fleetMap.setView(center, car.geofence ? 9 : fleetMap.getZoom());
    Market.message("Chạm vào bản đồ để chọn tâm vùng theo dõi.");
    document.getElementById("fleetMap").scrollIntoView({ behavior: "smooth" });
}

function previewGeofence() {
    const form = document.getElementById("fleetGeofenceForm");
    if (fleet.preview) fleet.preview.remove();
    if (!fleet.editingCar || !form.lat.value || !form.lng.value) return;
    fleet.preview = L.circle([Number(form.lat.value), Number(form.lng.value)], {
        radius: Number(form.radiusKm.value || 1) * 1000,
        color: "#1ea896",
        weight: 2,
        fillOpacity: 0.08,
    }).addTo(fleetMap);
}

function stopEditing() {
    fleet.editingCar = null;
    document.getElementById("fleetGeofenceForm").hidden = true;
    document.getElementById("fleetMap").classList.remove("is-picking");
    if (fleet.preview) fleet.preview.remove();
    fleet.preview = null;
}

fleetMap.on("click", (event) => {
    if (!fleet.editingCar) return;
    const form = document.getElementById("fleetGeofenceForm");
    form.lat.value = event.latlng.lat.toFixed(6);
    form.lng.value = event.latlng.lng.toFixed(6);
    previewGeofence();
});
document.getElementById("fleetGeofenceForm").addEventListener("input", previewGeofence);
document.getElementById("fleetGeofenceCancel").addEventListener("click", stopEditing);
document.getElementById("fleetGeofenceForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = event.target;
    const car = fleet.editingCar;
    Market.run(async () => {
        await Market.put(`/tracking/cars/${car.id}/geofence`, {
            centerLatitude: Number(form.lat.value),
            centerLongitude: Number(form.lng.value),
            radiusKm: Number(form.radiusKm.value),
            isEnabled: form.enabled.checked,
        });
        stopEditing();
        Market.message(`Đã lưu vùng theo dõi cho ${car.licensePlate}.`);
        await loadFleet();
    });
});
document.addEventListener("click", (event) => {
    const focus = event.target.closest("[data-focus]");
    const ack = event.target.closest("[data-ack]");
    const edit = event.target.closest("[data-edit-car]");
    if (focus) fleetMap.setView(focus.dataset.focus.split(",").map(Number), 15);
    if (edit) editCar(Number(edit.dataset.editCar));
    if (ack)
        Market.run(async () => {
            await Market.post(`/tracking/alerts/${ack.dataset.ack}/ack`);
            await loadFleet();
        });
});

Market.run(async () => {
    await loadFleet();
    setInterval(() => {
        if (!document.hidden) loadFleet().catch((error) => Market.message(error.message, true));
    }, 10000);
});
