const hostCarForm = document.getElementById("hostCarForm");
const hostCarId = Number(new URLSearchParams(location.search).get("id"));
let hostCarOriginal = null;
// Vị trí đậu xe: ghim trên bản đồ, khách chỉ thấy khu vực lệch vài trăm mét cho tới khi đơn được xác nhận.
function showPlaceMap() {
    const { latitude, longitude, city, rentalLocation } = hostCarForm.elements;
    const point = latitude.value && longitude.value ? [Number(latitude.value), Number(longitude.value)] : null;
    const state = document.getElementById("pinState");
    if (point) state.textContent = "Đã ghim vị trí xe. Kéo ghim nếu cần chỉnh lại.";
    return PlacePicker.open({
        element: "placeMap",
        button: document.getElementById("findPlace"),
        address: () => [rentalLocation.value.trim(), city.value.trim()].filter(Boolean).join(", "),
        point,
        title: "Nơi đậu xe",
        onPick({ lat, lng }) {
            latitude.value = lat;
            longitude.value = lng;
            state.textContent = "Đã ghim vị trí xe. Kéo ghim nếu cần chỉnh lại.";
        },
    }).catch((error) => (state.textContent = error.message));
}
function syncDelivery() {
    for (const label of hostCarForm.querySelectorAll("[data-delivery]")) label.hidden = !hostCarForm.elements.deliveryEnabled.checked;
}
hostCarForm.elements.deliveryEnabled.addEventListener("change", syncDelivery);
// Ô bỏ trống dùng mức chung của sàn; hiện mức đó làm gợi ý.
Market.api("/public-settings")
    .then(({ policy }) => {
        for (const input of hostCarForm.querySelectorAll("[data-policy]")) input.placeholder = `Mức chung: ${Number(policy[input.dataset.policy] || 0).toLocaleString("vi-VN")}`;
    })
    .catch(() => {});
Market.run(async () => {
    if (!hostCarId) return void showPlaceMap();
    hostCarOriginal = (await Market.api("/hosts/cars")).find((c) => c.id === hostCarId);
    if (!hostCarOriginal) throw new Error("Không tìm thấy xe của bạn");
    Object.assign(hostCarOriginal, await Market.api(`/hosts/cars/${hostCarId}/documents`));
    for (const element of hostCarForm.elements) {
        if (element.type === "file" || !element.name) continue;
        if (element.type === "checkbox") {
            element.checked = !!hostCarOriginal[element.name];
            continue;
        }
        const value = hostCarOriginal[element.name];
        if (value != null) element.value = element.type === "date" || element.dataset.picker === "date" ? String(value).slice(0, 10) : value;
    }
    syncDelivery();
    showPlaceMap();
});
hostCarForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const button = hostCarForm.querySelector("button");
    button.disabled = true;
    Market.run(async () => {
        try {
            const data = Object.fromEntries(new FormData(hostCarForm));
            data.rowVersion = hostCarOriginal?.rowVersion || "";
            data.characteristics = hostCarOriginal?.characteristics || "";
            data.instantBook = hostCarForm.instantBook.checked;
            data.deliveryEnabled = hostCarForm.deliveryEnabled.checked;
            for (const key of [
                "seats",
                "year",
                "pricePerDay",
                "weekendPrice",
                "dailyKmLimit",
                "extraKmPrice",
                "securityDeposit",
                "holidayPrice",
                "lateFeePerHour",
                "deliveryFeePerKm",
                "deliveryMaxKm",
                "latitude",
                "longitude",
            ])
                data[key] = data[key] === "" ? null : Number(data[key]);
            const uploads = [];
            for (const file of hostCarForm.photos.files) uploads.push(await Market.upload(file, false));
            data.imageUrls = uploads.length ? uploads : [...(hostCarOriginal?.images || [])].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id).map((i) => i.imageUrl);
            data.imageUrl = data.imageUrls[0] || hostCarOriginal?.imageUrl || "";
            if (!data.imageUrl) throw new Error("Cần ít nhất một ảnh xe");
            for (const [input, key] of [
                ["registration", "registrationDocumentUrl"],
                ["inspection", "inspectionDocumentUrl"],
                ["insurance", "insuranceDocumentUrl"],
            ]) {
                data[key] = hostCarForm[input].files[0]
                    ? await Market.upload(hostCarForm[input].files[0])
                    : hostCarOriginal?.[key] || "";
                delete data[input];
                if (!data[key] && !hostCarId) throw new Error("Cần tải đủ ảnh đăng ký xe, đăng kiểm và bảo hiểm");
            }
            delete data.photos;
            const saved = hostCarId ? await Market.put(`/hosts/cars/${hostCarId}`, data) : await Market.post("/hosts/cars", data);
            location.href = `./host-cars.html?saved=${saved.listingStatus === "Approved" ? "live" : "review"}`;
        } finally {
            button.disabled = false;
        }
    });
});
