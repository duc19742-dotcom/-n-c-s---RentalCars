const hostCarForm = document.getElementById("hostCarForm");
const hostCarId = Number(new URLSearchParams(location.search).get("id"));
let hostCarOriginal = null;
Market.run(async () => {
    if (!hostCarId) return;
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
});
hostCarForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const button = hostCarForm.querySelector("button");
    button.disabled = true;
    Market.run(async () => {
        try {
            const data = Object.fromEntries(new FormData(hostCarForm));
            data.rowVersion = hostCarOriginal?.rowVersion || "";
            data.instantBook = hostCarForm.instantBook.checked;
            for (const key of [
                "seats",
                "year",
                "pricePerDay",
                "weekendPrice",
                "dailyKmLimit",
                "extraKmPrice",
                "securityDeposit",
            ])
                data[key] = data[key] === "" ? null : Number(data[key]);
            const uploads = [];
            for (const file of hostCarForm.photos.files) uploads.push(await Market.upload(file, false));
            data.imageUrls = uploads.length ? uploads : hostCarOriginal?.images?.map((i) => i.imageUrl) || [];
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
                if (!data[key]) throw new Error("Cần tải đầy đủ giấy tờ xe");
            }
            delete data.photos;
            if (hostCarId) await Market.put(`/hosts/cars/${hostCarId}`, data);
            else await Market.post("/hosts/cars", data);
            location.href = "./host.html";
        } finally {
            button.disabled = false;
        }
    });
});
