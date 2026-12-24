// Chọn một điểm trên bản đồ: bấm bản đồ, kéo ghim hoặc tìm theo địa chỉ. Dùng ở màn đặt xe và form đăng xe.
// Bản đồ chỉ tải khi cần tới, nên trang vẫn nhẹ với người không dùng.
const PlacePicker = (() => {
    let loading = null;
    const script = (src) => new Promise((resolve, reject) => document.head.append(Object.assign(document.createElement("script"), { src, onload: resolve, onerror: () => reject(new Error("Không tải được bản đồ")) })));
    function library() {
        if (!loading) {
            document.head.append(Object.assign(document.createElement("link"), { rel: "stylesheet", href: "./vendor/leaflet/leaflet.css" }));
            loading = script("./vendor/leaflet/leaflet.js").then(() => script("./js/map-common.js?v=61"));
        }
        return loading;
    }
    // Tìm địa chỉ bằng dữ liệu OpenStreetMap, chỉ gọi khi người dùng bấm nút. Máy chủ chính không mở được thì dùng Photon.
    async function find(text) {
        try {
            const response = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: text, format: "json", countrycodes: "vn", limit: 1 })}`);
            const [found] = response.ok ? await response.json() : [];
            if (found) return { lat: Number(found.lat), lng: Number(found.lon) };
            if (response.ok) return null;
        } catch {
            /* Thử nguồn thứ hai ngay bên dưới. */
        }
        // bbox: khung bao lãnh thổ Việt Nam.
        const result = await (await fetch(`https://photon.komoot.io/api/?${new URLSearchParams({ q: text, limit: 1, bbox: "102,8,110,24" })}`)).json();
        const point = result.features?.[0]?.geometry?.coordinates;
        return point ? { lat: point[1], lng: point[0] } : null;
    }
    // element: id khung bản đồ; button: nút tìm; address: hàm trả về địa chỉ đang nhập; point: điểm đã chọn (nếu có);
    // center + zoom: nơi mở bản đồ khi chưa có điểm; area: vùng tham khảo { lat, lng, label }; onPick: nhận điểm mới.
    async function open({ element, button, address, point, center, zoom = 13, area, title, onPick }) {
        const box = document.getElementById(element);
        if (!box || box.dataset.ready) return;
        box.dataset.ready = "1";
        await library();
        const map = MapKit.create(element);
        if (point) map.setView(point, 15);
        else if (center) map.setView(center, zoom);
        if (area) L.circle([area.lat, area.lng], { radius: 700, color: "#39473a", weight: 1.2, fillOpacity: 0.08 }).addTo(map).bindTooltip(area.label);
        const pin = L.marker(point || map.getCenter(), { draggable: true, icon: L.divIcon({ className: "", html: '<div class="place-pin"></div>', iconSize: [26, 26], iconAnchor: [13, 31] }), title });
        const place = ({ lat, lng }) => {
            pin.setLatLng([lat, lng]).addTo(map);
            onPick({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) });
        };
        if (point) pin.addTo(map);
        map.on("click", (event) => place(event.latlng));
        pin.on("dragend", () => place(pin.getLatLng()));
        button?.addEventListener("click", async () => {
            const text = address();
            if (!text) return UI.toast("Nhập địa chỉ trước khi tìm", "info");
            button.disabled = true;
            try {
                const found = await find(text);
                if (!found) return UI.toast("Chưa tìm thấy địa chỉ này. Hãy bấm trực tiếp lên bản đồ.", "info");
                map.setView(found, 16);
                place(found);
            } catch {
                UI.toast("Không tìm được địa chỉ. Hãy bấm trực tiếp lên bản đồ.", "info");
            } finally {
                button.disabled = false;
            }
        });
    }
    return { open };
})();
