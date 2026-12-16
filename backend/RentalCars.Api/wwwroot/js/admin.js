const createCarForm = document.getElementById("createCarForm");
const message = document.getElementById("message");
const adminCarList = document.getElementById("adminCarList");
const carIdInput = document.getElementById("carId");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEditButton");
const removeImageButton = document.getElementById("removeImageButton");
const imagePreviewList = document.getElementById("imagePreviewList");

let existingImageUrls = [];

function getToken() {
    return localStorage.getItem("token");
}

function formatMoney(value) {
    return formatVnd(value);
}

function encodeValue(value) {
    return encodeURIComponent(value || "");
}

function decodeValue(value) {
    return decodeURIComponent(value || "");
}
function renderImagePreviews(imageUrls) {
    if (!imageUrls.length) {
        imagePreviewList.innerHTML = '<p class="image-empty-note">Chưa có ảnh xe.</p>';
        return;
    }

    imagePreviewList.innerHTML = imageUrls
        .map(
            (url, index) => `
        <div class="admin-image-item">
            <img src="${safeImageUrl(url)}" alt="Ảnh xe ${index + 1}">
            ${index === 0 ? "<span>Ảnh đại diện</span>" : ""}
        </div>
    `,
        )
        .join("");
}

function resetForm() {
    createCarForm.reset();
    carIdInput.value = "";
    document.getElementById("status").value = "Available";
    document.getElementById("imageUrl").value = "";
    document.getElementById("imageFile").value = "";

    existingImageUrls = [];
    renderImagePreviews(existingImageUrls);

    submitButton.textContent = "Tạo xe";
    cancelEditButton.hidden = true;
}

async function uploadImage(file, token) {
    const formData = new FormData();
    formData.append("file", await shrinkImage(file));

    const response = await fetch(`${API_BASE_URL}/uploads`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
        },
        body: formData,
    });

    let result = {};
    const text = await response.text();

    if (text) {
        result = JSON.parse(text);
    }

    if (!response.ok) {
        throw new Error(result.message || "Tải ảnh lên thất bại");
    }

    return result.imageUrl;
}
document.getElementById("imageFile").addEventListener("change", function (event) {
    const files = Array.from(event.target.files);

    if (!files.length) {
        renderImagePreviews(existingImageUrls);
        return;
    }

    const previewUrls = files.map((file) => URL.createObjectURL(file));
    renderImagePreviews(previewUrls);
});

async function loadAdminCars() {
    try {
        const response = await fetch(`${API_BASE_URL}/cars`);
        const cars = await response.json();

        if (!response.ok) {
            adminCarList.innerHTML = "<p>Không tải được danh sách xe.</p>";
            return;
        }

        if (cars.length === 0) {
            adminCarList.innerHTML = "<p>Chưa có xe nào.</p>";
            return;
        }

        adminCarList.innerHTML = `<div class="data-table-shell">
            <table class="data-table data-table--cars">
                <thead>
                    <tr><th>STT</th><th>Xe</th><th>Biển số</th><th>Giá thuê/ngày</th><th>Địa điểm nhận</th><th>Trạng thái</th><th>Thao tác</th></tr>
                </thead>
                <tbody>
                    ${cars
                        .map(
                            (car, index) => `
                        <tr>
                            <td>${index + 1}</td>
                            <td>
                                <div class="car-cell">
                                    <img src="${safeImageUrl(car.imageUrl) || "./images/car-placeholder.svg"}" alt="${escapeText(car.model)}">
                                    <div><strong>${escapeText(car.brand)} ${escapeText(car.model)}</strong><small>Mã xe #${car.id}</small></div>
                                </div>
                            </td>
                            <td>${escapeText(car.licensePlate) || "Chưa cập nhật"}</td>
                            <td class="money-cell">${formatMoney(car.pricePerDay)}</td>
                            <td>${escapeText(car.rentalLocation) || "Chưa cập nhật"}</td>
                            <td><span class="table-status ${String(car.status).toLowerCase() === "available" ? "table-status--success" : "table-status--warning"}">${escapeText(({ Available: "Sẵn sàng", Maintenance: "Bảo trì", Unavailable: "Ngừng cho thuê" })[car.status] || car.status)}</span></td>
                            <td class="table-actions">
                                <button type="button" class="table-action" onclick="editCar(${car.id})">Sửa</button>
                                <button type="button" class="table-action table-action--danger" onclick="deleteCar(${car.id})">Xóa</button>
                            </td>
                        </tr>`,
                        )
                        .join("")}
                </tbody>
            </table>
        </div>`;
    } catch (error) {
        adminCarList.innerHTML = "<p>Lỗi máy chủ</p>";
        console.error(error);
    }
}

window.editCar = async function (id) {
    try {
        const response = await fetch(`${API_BASE_URL}/cars/${id}`);
        const car = await response.json();

        if (!response.ok) {
            message.textContent = "Không tải được thông tin xe.";
            message.style.color = "red";
            return;
        }

        carIdInput.value = car.id;
        document.getElementById("brand").value = car.brand || "";
        document.getElementById("model").value = car.model || "";
        document.getElementById("pricePerDay").value = car.pricePerDay || "";
        document.getElementById("licensePlate").value = car.licensePlate || "";
        document.getElementById("status").value = car.status || "Available";
        document.getElementById("characteristics").value = car.characteristics || "";
        document.getElementById("description").value = car.description || "";
        document.getElementById("amenities").value = car.amenities || "";
        document.getElementById("policies").value = car.policies || "";
        document.getElementById("rentalLocation").value = car.rentalLocation || "";

        existingImageUrls = car.images?.length
            ? car.images.sort((a, b) => a.sortOrder - b.sortOrder).map((image) => image.imageUrl)
            : car.imageUrl
              ? [car.imageUrl]
              : [];

        document.getElementById("imageUrl").value = existingImageUrls[0] || "";
        document.getElementById("imageFile").value = "";
        renderImagePreviews(existingImageUrls);

        submitButton.textContent = "Cập nhật xe";
        cancelEditButton.hidden = false;
        message.textContent = `Đang chỉnh sửa xe #${id}`;
        message.style.color = "blue";
    } catch (error) {
        message.textContent = "Không thể tải thông tin xe.";
        message.style.color = "red";
        console.error(error);
    }
};

window.deleteCar = async function (id) {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    const confirmed = await UI.confirm(`Xe #${id} sẽ bị xóa khỏi danh sách cho thuê.`, { title: "Xóa xe", okText: "Xóa xe", danger: true });

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/cars/${id}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || `Xóa xe thất bại: ${response.status}`;
            message.style.color = "red";
            return;
        }

        message.textContent = "Xóa xe thành công";
        message.style.color = "green";

        resetForm();
        loadAdminCars();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
};

createCarForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước.";
        message.style.color = "red";
        return;
    }

    const id = carIdInput.value;

    try {
        const imageFileInput = document.getElementById("imageFile");
        let imageUrls = [...existingImageUrls];

        if (imageFileInput.files.length > 0) {
            imageUrls = [];

            for (const file of imageFileInput.files) {
                const uploadedUrl = await uploadImage(file, token);
                imageUrls.push(uploadedUrl);
            }
        }

        if (!id && imageUrls.length === 0) {
            message.textContent = "Vui lòng chọn ít nhất một ảnh xe";
            message.style.color = "red";
            return;
        }

        if (id && imageUrls.length === 0) {
            message.textContent = "Xe cần có ít nhất một ảnh.";
            message.style.color = "red";
            return;
        }

        const carData = {
            brand: document.getElementById("brand").value.trim(),
            model: document.getElementById("model").value.trim(),
            licensePlate: document.getElementById("licensePlate").value.trim(),
            pricePerDay: Number(document.getElementById("pricePerDay").value),
            status: document.getElementById("status").value.trim(),
            imageUrl: imageUrls[0],
            imageUrls: imageUrls,
            characteristics: document.getElementById("characteristics").value.trim(),
            description: document.getElementById("description").value.trim(),
            amenities: document.getElementById("amenities").value.trim(),
            policies: document.getElementById("policies").value.trim(),
            rentalLocation: document.getElementById("rentalLocation").value.trim(),
        };

        const isEditMode = id !== "";
        const url = isEditMode ? `${API_BASE_URL}/cars/${id}` : `${API_BASE_URL}/cars`;
        const method = isEditMode ? "PUT" : "POST";

        const response = await fetch(url, {
            method: method,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(carData),
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || `${method} thất bại: ${response.status}`;
            message.style.color = "red";
            return;
        }

        message.textContent = isEditMode ? "Cập nhật xe thành công" : "Tạo xe thành công";
        message.style.color = "green";

        resetForm();
        loadAdminCars();
    } catch (error) {
        message.textContent = error.message || "Không thể kết nối đến máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});

removeImageButton.addEventListener("click", async function () {
    const token = getToken();
    const id = carIdInput.value;
    const imageUrl = document.getElementById("imageUrl").value.trim();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    if (!id) {
        document.getElementById("imageFile").value = "";
        document.getElementById("imageUrl").value = "";
        imagePreview.src = "";
        imagePreview.style.display = "none";
        message.textContent = "Đã xóa ảnh khỏi biểu mẫu";
        message.style.color = "orange";
        return;
    }

    if (!imageUrl) {
        message.textContent = "Không có ảnh để xóa";
        message.style.color = "orange";
        return;
    }

    const confirmed = await UI.confirm("Ảnh hiện tại của xe sẽ bị xóa.", { title: "Xóa ảnh", okText: "Xóa ảnh", danger: true });

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/cars/${id}/image`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || `Xóa ảnh thất bại: ${response.status}`;
            message.style.color = "red";
            return;
        }

        document.getElementById("imageFile").value = "";
        document.getElementById("imageUrl").value = "";
        imagePreview.src = "";
        imagePreview.style.display = "none";

        message.textContent = "Xóa ảnh thành công";
        message.style.color = "green";
        loadAdminCars();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});

cancelEditButton.addEventListener("click", function () {
    resetForm();
    message.textContent = "Đã hủy chỉnh sửa";
    message.style.color = "gray";
});

resetForm();
loadAdminCars();
