const createCarForm = document.getElementById("createCarForm");
const message = document.getElementById("message");
const adminCarList = document.getElementById("adminCarList");
const carIdInput = document.getElementById("carId");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEditButton");
const removeImageButton = document.getElementById("removeImageButton");
const imagePreview = document.getElementById("imagePreview");

function getToken() {
    return localStorage.getItem("token");
}

function formatMoney(value) {
    return Number(value).toLocaleString("vi-VN");
}

function encodeValue(value) {
    return encodeURIComponent(value || "");
}

function decodeValue(value) {
    return decodeURIComponent(value || "");
}

function resetForm() {
    createCarForm.reset();
    carIdInput.value = "";
    document.getElementById("status").value = "Available";
    document.getElementById("imageUrl").value = "";
    document.getElementById("imageFile").value = "";
    imagePreview.src = "";
    imagePreview.style.display = "none";
    submitButton.textContent = "Tạo xe";
}

async function uploadImage(file, token) {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${API_BASE_URL}/uploads`, {
        method: "POST",
        headers: {
            "Authorization": `Bearer ${token}`
        },
        body: formData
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

        adminCarList.innerHTML = cars.map(car => `
            <div class="card car-card">
                <div class="car-card__image-wrap">
                    <img src="${car.imageUrl || "https://placehold.co/800x520/eef3f8/1f2937?text=Rental+Car"}" alt="${car.model}" class="car-card__image">
                </div>

                <div class="car-card__content">
                    <div class="car-card__top">
                        <div>
                            <p class="car-card__eyebrow">Mã xe #${car.id}</p>
                            <h3>${car.brand} ${car.model}</h3>
                        </div>
                        <span class="status-badge ${String(car.status).toLowerCase() === "available" ? "status-badge--available" : "status-badge--unavailable"}">
                            ${car.status}
                        </span>
                    </div>

                    <p class="car-card__price">${formatMoney(car.pricePerDay)} VND</p>
                    <p><strong>Đặc điểm:</strong> ${car.characteristics || "Chưa có đặc điểm"}</p>
                    <p><strong>Mô tả:</strong> ${car.description || "Chưa có mô tả"}</p>
                    <p><strong>Tiện nghi:</strong> ${car.amenities || "Chưa có tiện nghi"}</p>
                    <p><strong>Chính sách:</strong> ${car.policies || "Chưa có chính sách"}</p>
                    <p><strong>Địa điểm thuê:</strong> ${car.rentalLocation || "Chưa có địa điểm thuê"}</p>
                    <p><strong>Biển số:</strong> ${car.licensePlate || "Chưa cập nhật"}</p>

                    <div class="car-card__actions">
                        <button
                            type="button"
                            class="action-button action-button--primary"
                            onclick="editCar(${car.id}, '${encodeValue(car.brand)}', '${encodeValue(car.model)}', ${car.pricePerDay}, '${encodeValue(car.status)}', '${encodeValue(car.imageUrl)}', '${encodeValue(car.licensePlate)}', '${encodeValue(car.characteristics)}', '${encodeValue(car.description)}', '${encodeValue(car.amenities)}', '${encodeValue(car.policies)}', '${encodeValue(car.rentalLocation)}')">
                            Sửa
                        </button>

                        <button
                            type="button"
                            class="action-button action-button--danger"
                            onclick="deleteCar(${car.id})">
                            Xóa
                        </button>
                    </div>
                </div>
            </div>
        `).join("");
    } catch (error) {
        adminCarList.innerHTML = "<p>Lỗi máy chủ</p>";
        console.error(error);
    }
}

window.editCar = function (id, brand, model, pricePerDay, licensePlate, status, imageUrl, characteristics, description, amenities, policies, rentalLocation) {
    const decodedImageUrl = decodeValue(imageUrl);

    carIdInput.value = id;
    document.getElementById("brand").value = decodeValue(brand);
    document.getElementById("model").value = decodeValue(model);
    document.getElementById("pricePerDay").value = pricePerDay;
    document.getElementById("licensePlate").value = decodeValue(licensePlate);
    document.getElementById("status").value = decodeValue(status);
    document.getElementById("imageUrl").value = decodedImageUrl;
    document.getElementById("characteristics").value = decodeValue(characteristics);
    document.getElementById("description").value = decodeValue(description);
    document.getElementById("amenities").value = decodeValue(amenities);
    document.getElementById("policies").value = decodeValue(policies);
    document.getElementById("rentalLocation").value = decodeValue(rentalLocation);

    if (decodedImageUrl) {
        imagePreview.src = decodedImageUrl;
        imagePreview.style.display = "block";
    } else {
        imagePreview.src = "";
        imagePreview.style.display = "none";
    }

    submitButton.textContent = "Cập nhật xe";
    message.textContent = `Đang chỉnh sửa xe #${id}`;
    message.style.color = "blue";
};

window.deleteCar = async function (id) {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    const confirmed = confirm(`Bạn có muốn xóa xe #${id} không?`);

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/cars/${id}`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${token}`
            }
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
    const imageFileInput = document.getElementById("imageFile");
    let imageUrl = document.getElementById("imageUrl").value.trim();

    try {
        if (imageFileInput.files.length > 0) {
            imageUrl = await uploadImage(imageFileInput.files[0], token);
            document.getElementById("imageUrl").value = imageUrl;
            imagePreview.src = imageUrl;
            imagePreview.style.display = "block";
        }

        if (!imageUrl) {
            message.textContent = "Vui lòng chọn ảnh";
            message.style.color = "red";
            return;
        }

        const carData = {
            brand: document.getElementById("brand").value.trim(),
            model: document.getElementById("model").value.trim(),
            pricePerDay: Number(document.getElementById("pricePerDay").value),
            licensePlate: document.getElementById("licensePlate").value.trim(),
            status: document.getElementById("status").value.trim(),
            imageUrl: imageUrl,
            characteristics: document.getElementById("characteristics").value.trim(),
            description: document.getElementById("description").value.trim(),
            amenities: document.getElementById("amenities").value.trim(),
            policies: document.getElementById("policies").value.trim(),
            rentalLocation: document.getElementById("rentalLocation").value.trim()
        };

        const isEditMode = id !== "";
        const url = isEditMode ? `${API_BASE_URL}/cars/${id}` : `${API_BASE_URL}/cars`;
        const method = isEditMode ? "PUT" : "POST";

        const response = await fetch(url, {
            method: method,
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(carData)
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

    const confirmed = confirm("Bạn có muốn xóa ảnh hiện tại không?");

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/cars/${id}/image`, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${token}`
            }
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
