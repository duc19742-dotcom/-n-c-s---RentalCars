// Trang Xe của quản trị: xem toàn bộ xe trên sàn, tạm ẩn hoặc mở lại, thêm xe hộ chủ xe.
// Xe đã có chủ thì chủ xe tự sửa; quản trị chỉ sửa, xóa được xe chưa giao cho ai.
const carForm = document.getElementById("createCarForm");
const carMessage = document.getElementById("message");
const carList = document.getElementById("adminCarList");
const imagePreviewList = document.getElementById("imagePreviewList");
const NUMBER_FIELDS = ["year", "seats", "pricePerDay", "weekendPrice", "holidayPrice", "securityDeposit"];
const LISTING = { Approved: ["Đang hiển thị", "success"], Pending: ["Chờ duyệt", "warning"], Rejected: ["Bị từ chối", "danger"], Suspended: ["Tạm ẩn", "danger"], Draft: ["Bản nháp", "warning"] };
const CAR_STATUS = { Available: "Sẵn sàng", Maintenance: "Bảo trì", Unavailable: "Ngừng cho thuê" };
let allCars = [];
let editingCar = null;

function carNotice(text, error = false) {
    carMessage.textContent = text;
    carMessage.className = `form-message form-message--${error ? "error" : "success"}`;
}
function carImages(car) {
    const images = [...(car?.images || [])].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id).map((image) => image.imageUrl);
    return images.length ? images : car?.imageUrl ? [car.imageUrl] : [];
}
function previewImages(urls) {
    imagePreviewList.innerHTML = urls.length
        ? urls.map((url, index) => `<div class="admin-image-item"><img src="${escapeText(url.startsWith("blob:") ? url : CarUI.thumb(url, 480))}" alt="Ảnh xe ${index + 1}">${index === 0 ? "<span>Ảnh bìa</span>" : ""}</div>`).join("")
        : '<p class="image-empty-note">Chưa có ảnh xe.</p>';
}
function resetForm() {
    editingCar = null;
    carForm.reset();
    carForm.elements.id.value = "";
    document.getElementById("ownerField").hidden = false;
    document.getElementById("submitButton").textContent = "Tạo xe";
    carNotice("");
    previewImages([]);
}
function carRow(car, owners) {
    const [listing, tone] = LISTING[car.listingStatus] || [car.listingStatus, "warning"];
    const actions = car.ownerUserId
        ? [
              car.listingStatus === "Approved" ? `<a class="table-action" href="./car-details.html?carId=${car.id}">Xem</a>` : "",
              car.listingStatus === "Pending" ? '<a class="table-action" href="./admin-marketplace.html">Duyệt</a>' : "",
              car.listingStatus === "Approved" ? `<button type="button" class="table-action table-action--danger" data-suspend-car="${car.id}">Tạm ẩn</button>` : "",
              car.listingStatus === "Suspended" ? `<button type="button" class="table-action" data-resume-car="${car.id}">Mở lại</button>` : "",
          ].join("")
        : `<button type="button" class="table-action" data-edit-car="${car.id}">Sửa</button><button type="button" class="table-action table-action--danger" data-delete-car="${car.id}">Xóa</button>`;
    return `<tr>
        <td><div class="car-cell"><img src="${escapeText(CarUI.thumb(car.imageUrl, 480))}" alt="" loading="lazy"><div><strong>${escapeText(car.brand)} ${escapeText(car.model)}</strong><small>#${car.id} · ${escapeText(car.licensePlate || "Chưa có biển số")}</small></div></div></td>
        <td>${escapeText(owners.get(car.ownerUserId) || (car.ownerUserId ? `Chủ xe #${car.ownerUserId}` : "Chưa giao"))}</td>
        <td class="money-cell">${Market.money(car.pricePerDay)}</td>
        <td>${escapeText(car.city || "")}</td>
        <td><span class="table-status table-status--${tone}">${escapeText(listing)}</span>${car.status !== "Available" ? `<small class="trip-muted"> ${escapeText(CAR_STATUS[car.status] || car.status)}</small>` : ""}</td>
        <td class="table-actions">${actions}</td></tr>`;
}
async function loadAdminCars() {
    const [cars, hosts] = await Promise.all([Market.api("/cars"), Market.api("/hosts")]);
    allCars = [...cars].sort((a, b) => b.id - a.id);
    const owners = new Map(hosts.map((host) => [host.userId, host.displayName]));
    carForm.elements.ownerUserId.innerHTML = `<option value="">Để sau</option>${hosts.filter((host) => host.status === "Approved").map((host) => `<option value="${host.userId}">${escapeText(host.displayName)}</option>`).join("")}`;
    carList.innerHTML = allCars.length
        ? `<div class="data-table-shell"><table class="data-table data-table--cars"><thead><tr><th>Xe</th><th>Chủ xe</th><th>Giá/ngày</th><th>Thành phố</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>${allCars.map((car) => carRow(car, owners)).join("")}</tbody></table></div>`
        : "<p>Chưa có xe nào.</p>";
}
function editCar(id) {
    resetForm();
    editingCar = allCars.find((car) => car.id === id);
    if (!editingCar) return;
    for (const element of carForm.elements) if (element.name && element.type !== "file" && editingCar[element.name] != null) element.value = editingCar[element.name];
    document.getElementById("ownerField").hidden = true;
    document.getElementById("submitButton").textContent = "Lưu thay đổi";
    previewImages(carImages(editingCar));
}
document.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-edit-car],[data-delete-car],[data-suspend-car],[data-resume-car]");
    if (!button) return;
    const { editCar: edit, deleteCar: remove, suspendCar: suspend, resumeCar: resume } = button.dataset;
    if (edit) return editCar(Number(edit));
    const car = allCars.find((item) => item.id === Number(remove || suspend || resume));
    const name = `${car.brand} ${car.model} (${car.licensePlate})`;
    try {
        if (remove) {
            if (!(await UI.confirm(`${name} sẽ bị xóa hẳn.`, { title: "Xóa xe", okText: "Xóa xe", danger: true }))) return;
            await Market.api(`/cars/${car.id}`, { method: "DELETE" });
            UI.toast("Đã xóa xe");
        } else {
            const note = await UI.prompt(suspend ? "Lý do, chủ xe sẽ nhận được" : "Ghi chú", { title: `${suspend ? "Tạm ẩn" : "Mở lại"} ${name}`, multiline: true, required: !!suspend, danger: !!suspend, okText: suspend ? "Tạm ẩn" : "Mở lại" });
            if (note === null) return;
            await Market.put(`/hosts/cars/${car.id}/suspension`, { approve: !suspend, note });
            UI.toast(suspend ? "Đã tạm ẩn xe khỏi sàn" : "Xe đã hiển thị trở lại");
        }
        await loadAdminCars();
    } catch (error) {
        UI.toast(error.message, "error");
    }
});
carForm.elements.photos.addEventListener("change", (event) => {
    const files = [...event.target.files];
    previewImages(files.length ? files.map((file) => URL.createObjectURL(file)) : carImages(editingCar));
});
document.getElementById("cancelEditButton").addEventListener("click", resetForm);
carForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = document.getElementById("submitButton");
    button.disabled = true;
    try {
        const { id, ownerUserId, photos, ...data } = Object.fromEntries(new FormData(carForm));
        for (const key of NUMBER_FIELDS) data[key] = data[key] === "" ? null : Number(data[key]);
        data.securityDeposit ??= 0;
        const uploads = [];
        for (const file of carForm.elements.photos.files) uploads.push(await Market.upload(file, false));
        data.imageUrls = uploads.length ? uploads : carImages(editingCar);
        data.imageUrl = data.imageUrls[0] || "";
        if (!data.imageUrl) throw new Error("Hãy chọn ít nhất một ảnh xe.");
        if (editingCar) {
            // Giữ các trường không có trên form (giới hạn km, phí giao xe, vị trí…) thay vì gửi trống làm mất dữ liệu.
            const { images, owner, bookings, rowVersion, ...kept } = editingCar;
            await Market.put(`/cars/${editingCar.id}`, { ...kept, ...data });
        } else {
            const created = await Market.post("/cars", data);
            if (ownerUserId) await Market.put(`/hosts/cars/${created.id}/owner`, { ownerUserId: Number(ownerUserId) });
        }
        const done = editingCar ? "Đã lưu thay đổi" : ownerUserId ? "Đã tạo xe. Chủ xe cần bổ sung giấy tờ rồi gửi duyệt." : "Đã tạo xe. Xe chỉ cho thuê được sau khi giao cho chủ xe.";
        resetForm();
        carNotice(done);
        UI.toast(done);
        await loadAdminCars();
    } catch (error) {
        carNotice(error.message, true);
    } finally {
        button.disabled = false;
    }
});
previewImages([]);
loadAdminCars().catch((error) => (carList.innerHTML = `<p>${escapeText(error.message)}</p>`));
