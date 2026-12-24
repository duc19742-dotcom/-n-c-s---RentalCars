// Tiện ích bản đồ dùng chung (Leaflet).
// Nền Esri là nguồn chính: tile OpenStreetMap ghi tên Hoàng Sa, Trường Sa bằng tiếng Trung và nhiều mạng ở Việt Nam
// không mở được. Nguồn chính lỗi thì dùng nền xám cùng nhà cung cấp.
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services/";
const MAP_TILES = [
    { url: `${ESRI}World_Street_Map/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 19 },
    { url: `${ESRI}Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, maxNativeZoom: 16 },
];
const ISLANDS = [
    ["Quần đảo Hoàng Sa<br>(Việt Nam)", [16.4, 112.0]],
    ["Quần đảo Trường Sa<br>(Việt Nam)", [9.6, 113.6]],
];
const MapKit = {
    addTiles(map, index = 0) {
        const { url, maxNativeZoom } = MAP_TILES[index];
        const layer = L.tileLayer(url, { maxZoom: 19, maxNativeZoom, attribution: "&copy; Esri, HERE, Garmin, OpenStreetMap" });
        let working = false;
        layer.on("tileload", () => (working = true));
        layer.on("tileerror", () => {
            if (working || !map.hasLayer(layer) || !MAP_TILES[index + 1]) return;
            map.removeLayer(layer);
            MapKit.addTiles(map, index + 1);
        });
        layer.addTo(map);
    },
    addIslands(map) {
        for (const [name, point] of ISLANDS)
            L.marker(point, { interactive: false, keyboard: false, icon: L.divIcon({ className: "map-island", html: name, iconSize: [130, 30] }) }).addTo(map);
    },
    create(elementId, options = {}) {
        const map = L.map(elementId, { zoomControl: true, ...options }).setView([16.05, 106.2], 6);
        MapKit.addTiles(map);
        MapKit.addIslands(map);
        return map;
    },
    pin(kind = "ok") {
        return L.divIcon({ className: "", html: `<div class="car-pin car-pin--${kind}"></div>`, iconSize: [18, 18], iconAnchor: [9, 9] });
    },
    sessionKind(session) {
        if (session.status !== "Active") return "muted";
        if (session.isOutOfZone) return "danger";
        if (session.isConnectionLost) return "warning";
        return "ok";
    },
    km: (value) => `${Number(value || 0).toLocaleString("vi-VN", { maximumFractionDigits: 2 })} km`,
    speed: (value) => (value == null ? "—" : `${Math.round(value)} km/h`),
    minutes(value) {
        const total = Math.round(Number(value || 0));
        return total >= 60 ? `${Math.floor(total / 60)} giờ ${total % 60} phút` : `${total} phút`;
    },
    ago(value) {
        if (!value) return "chưa có dữ liệu";
        const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000);
        if (seconds < 60) return `${Math.round(seconds)} giây trước`;
        if (seconds < 3600) return `${Math.round(seconds / 60)} phút trước`;
        return `${Math.round(seconds / 3600)} giờ trước`;
    },
    alertLabel(kind) {
        return (
            {
                OutOfZone: "Ra khỏi vùng theo dõi",
                BackInZone: "Quay lại vùng",
                ConnectionLost: "Mất kết nối",
                Reconnected: "Kết nối lại",
                SharingStopped: "Khách dừng chia sẻ",
            }[kind] || kind
        );
    },
    sessionBadge(session) {
        if (session.status !== "Active") return '<span class="gps-badge gps-badge--muted">Đã dừng</span>';
        if (session.isOutOfZone) return '<span class="gps-badge gps-badge--danger">Ngoài vùng</span>';
        if (session.isConnectionLost) return '<span class="gps-badge gps-badge--warning">Mất kết nối</span>';
        return '<span class="gps-badge gps-badge--ok">Đang theo dõi</span>';
    },
    // Chuyển giờ nhập trên datetime-local (giờ Việt Nam) sang ISO UTC cho API.
    vnInputToIso(value) {
        return value ? new Date(`${value}:00+07:00`).toISOString() : "";
    },
    isoToVnInput(value) {
        return value ? new Date(new Date(value).getTime() + 7 * 3600000).toISOString().slice(0, 16) : "";
    },
};
