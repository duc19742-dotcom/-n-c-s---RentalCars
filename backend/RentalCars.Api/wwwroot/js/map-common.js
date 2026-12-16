// Tiện ích bản đồ dùng chung (Leaflet + bản đồ nền OpenStreetMap).
// Production nên dùng nhà cung cấp tile có hợp đồng; tile.openstreetmap.org chỉ phù hợp lưu lượng nhỏ.
const MapKit = {
    create(elementId, options = {}) {
        const map = L.map(elementId, { zoomControl: true, ...options }).setView([16.05, 106.2], 6);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        }).addTo(map);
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
