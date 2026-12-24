const accountForm = document.getElementById("accountForm");
const message = document.getElementById("message");
const resetButton = document.getElementById("resetButton");
const fullNameInput = document.getElementById("fullName");
const emailInput = document.getElementById("email");
const phoneNumberInput = document.getElementById("phoneNumber");
const dateOfBirthInput = document.getElementById("dateOfBirth");
const genderInput = document.getElementById("gender");
const avatarUrlInput = document.getElementById("avatarUrl");
const addressInput = document.getElementById("address");
const avatarPreview = document.getElementById("avatarPreview");
const previewName = document.getElementById("previewName");
const previewEmail = document.getElementById("previewEmail");
const driverLicenseForm = document.getElementById("driverLicenseForm");
const driverLicenseMessage = document.getElementById("driverLicenseMessage");
const driverLicenseStatusBadge = document.getElementById("driverLicenseStatusBadge");
const driverLicenseReviewNote = document.getElementById("driverLicenseReviewNote");
const submitDriverLicenseButton = document.getElementById("submitDriverLicenseButton");
const licenseNumberInput = document.getElementById("licenseNumber");
const licenseFullNameInput = document.getElementById("licenseFullName");
const licenseDateOfBirthInput = document.getElementById("licenseDateOfBirth");
const frontLicenseImageInput = document.getElementById("frontLicenseImage");
const backLicenseImageInput = document.getElementById("backLicenseImage");
const frontLicensePreview = document.getElementById("frontLicensePreview");
const backLicensePreview = document.getElementById("backLicensePreview");

let originalProfile = null;
let avatarImageUrl = "";
let frontImageUrl = "";
let backImageUrl = "";

function getToken() {
    return localStorage.getItem("token");
}

function setMessage(element, text, type = "") {
    element.textContent = text;
    element.className = `form-message ${type ? `form-message--${type}` : ""}`.trim();
}

function showImage(preview, source) {
    preview.src = source || "";
    preview.classList.toggle("is-visible", Boolean(source));
}

function updatePreview(source = avatarImageUrl) {
    previewName.textContent = fullNameInput.value.trim() || "Khách hàng";
    previewEmail.textContent = emailInput.value.trim() || "Thông tin tài khoản";
    avatarPreview.src = source || "./images/avatar-placeholder.svg";
}

// Hồ sơ hiện dạng tóm tắt; form chỉ mở khi bấm "Sửa thông tin" (giảm 14 ô nhập luôn mở sẵn trên trang).
function renderProfileSummary(profile) {
    const facts = [
        ["Họ và tên", profile.fullName],
        ["Email / tên đăng nhập", profile.email],
        ["Số điện thoại", profile.phoneNumber],
        ["Ngày sinh", profile.dateOfBirth ? formatDateOnly(profile.dateOfBirth) : ""],
        ["Giới tính", profile.gender],
        ["Địa chỉ", profile.address],
    ];
    document.getElementById("profileFacts").innerHTML = facts
        .map(([label, value]) => `<div><dt>${label}</dt><dd>${value ? escapeText(value) : '<span class="trip-muted">Chưa có</span>'}</dd></div>`)
        .join("");
    document.getElementById("summaryAvatar").src = profile.avatarUrl || "./images/avatar-placeholder.svg";
}
function setProfileEditing(editing) {
    document.getElementById("profileEdit").hidden = !editing;
    document.getElementById("profileSummary").hidden = editing;
    if (editing) fullNameInput.focus();
}
document.getElementById("editProfile").addEventListener("click", () => setProfileEditing(true));

function fillProfileForm(profile) {
    renderProfileSummary(profile);
    fullNameInput.value = profile.fullName || "";
    emailInput.value = profile.email || "";
    phoneNumberInput.value = profile.phoneNumber || "";
    dateOfBirthInput.value = profile.dateOfBirth ? profile.dateOfBirth.split("T")[0] : "";
    genderInput.value = profile.gender || "";
    addressInput.value = profile.address || "";
    avatarImageUrl = profile.avatarUrl || "";
    avatarUrlInput.value = "";
    updatePreview();
}

async function uploadImage(file, isLicense = false) {
    const formData = new FormData();
    formData.append("file", await shrinkImage(file, isLicense ? 2400 : 1200, isLicense ? 0.9 : 0.84));

    const response = await fetch(`${API_BASE_URL}/uploads?isLicense=${isLicense}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${getToken()}` },
        body: formData,
    });
    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.message || "Tải ảnh lên thất bại.");
    }

    return result.imageUrl;
}

function renderDriverLicenseStatus(verification) {
    const status = verification?.status || "NotSubmitted";
    driverLicenseStatusBadge.className = "status-badge status-badge--neutral";
    driverLicenseReviewNote.textContent = "";
    submitDriverLicenseButton.disabled = false;

    if (status === "Approved") {
        driverLicenseStatusBadge.textContent = "Đã xác minh";
        driverLicenseStatusBadge.className = "status-badge status-badge--success";
        submitDriverLicenseButton.disabled = true;
        submitDriverLicenseButton.textContent = "Đã được duyệt";
    } else if (status === "Pending") {
        driverLicenseStatusBadge.textContent = "Chờ duyệt";
        driverLicenseStatusBadge.className = "status-badge status-badge--warning";
        submitDriverLicenseButton.disabled = true;
        submitDriverLicenseButton.textContent = "Đang chờ duyệt";
        driverLicenseReviewNote.textContent = "Hồ sơ của bạn đang được nhân viên kiểm tra.";
    } else if (status === "Rejected") {
        driverLicenseStatusBadge.textContent = "Bị từ chối";
        driverLicenseStatusBadge.className = "status-badge status-badge--danger";
        submitDriverLicenseButton.textContent = "Gửi lại hồ sơ";
        driverLicenseReviewNote.textContent =
            verification.rejectionReason || "Hồ sơ chưa đạt yêu cầu. Vui lòng gửi lại ảnh rõ hơn.";
    } else {
        driverLicenseStatusBadge.textContent = "Chưa xác minh";
        submitDriverLicenseButton.textContent = "Gửi yêu cầu xác minh";
    }
}

function fillDriverLicenseForm(verification) {
    document.getElementById("licenseClass").value = verification?.licenseClass || "";
    document.getElementById("licenseExpiry").value = verification?.expiresOn?.slice(0, 10) || "";
    licenseNumberInput.value = verification?.licenseNumber || "";
    licenseFullNameInput.value = verification?.fullName || "";
    licenseDateOfBirthInput.value = verification?.dateOfBirth ? verification.dateOfBirth.split("T")[0] : "";
    frontImageUrl = verification?.frontImageUrl || "";
    backImageUrl = verification?.backImageUrl || "";
    loadPrivateImage(frontLicensePreview, frontImageUrl);
    loadPrivateImage(backLicensePreview, backImageUrl);
    renderDriverLicenseStatus(verification);
    const status = verification?.status || "NotSubmitted";
    const locked = ["Approved", "Pending"].includes(status);
    driverLicenseForm.hidden = locked;
    document.querySelector(".license-intro").hidden = locked;
    document.getElementById("requestLicenseUpdate").hidden = status !== "Approved";
    const facts = document.getElementById("licenseFacts");
    facts.hidden = !locked;
    facts.innerHTML = locked
        ? [
              ["Hạng", verification.licenseClass],
              ["Số GPLX", verification.licenseNumber],
              ["Họ tên trên GPLX", verification.fullName],
              ["Hết hạn", verification.expiresOn ? formatDateOnly(verification.expiresOn) : ""],
          ]
              .map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeText(value || "—")}</dd></div>`)
              .join("")
        : "";
}

async function loadDriverLicenseVerification() {
    if (!getToken()) return;

    try {
        const response = await fetch(`${API_BASE_URL}/driver-license/me`, {
            headers: { Authorization: `Bearer ${getToken()}` },
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            setMessage(driverLicenseMessage, result.message || "Không thể tải thông tin GPLX.", "error");
            return;
        }

        fillDriverLicenseForm(result);
    } catch (error) {
        setMessage(driverLicenseMessage, "Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
}

frontLicenseImageInput?.addEventListener("change", () => {
    const file = frontLicenseImageInput.files?.[0];
    if (file) showImage(frontLicensePreview, URL.createObjectURL(file));
});

backLicenseImageInput?.addEventListener("change", () => {
    const file = backLicenseImageInput.files?.[0];
    if (file) showImage(backLicensePreview, URL.createObjectURL(file));
});

avatarUrlInput?.addEventListener("change", () => {
    const file = avatarUrlInput.files?.[0];
    if (file) updatePreview(URL.createObjectURL(file));
});

driverLicenseForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!getToken()) {
        setMessage(driverLicenseMessage, "Bạn cần đăng nhập trước.", "error");
        return;
    }

    const frontFile = frontLicenseImageInput.files?.[0];
    const backFile = backLicenseImageInput.files?.[0];
    if (!frontImageUrl && !frontFile) {
        setMessage(driverLicenseMessage, "Vui lòng chọn ảnh mặt trước GPLX.", "error");
        return;
    }
    if (!backImageUrl && !backFile) {
        setMessage(driverLicenseMessage, "Vui lòng chọn ảnh mặt sau GPLX.", "error");
        return;
    }

    try {
        submitDriverLicenseButton.disabled = true;
        submitDriverLicenseButton.textContent = "Đang gửi...";
        if (frontFile) frontImageUrl = await uploadImage(frontFile, true);
        if (backFile) backImageUrl = await uploadImage(backFile, true);

        const response = await fetch(`${API_BASE_URL}/driver-license/submit`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${getToken()}`,
            },
            body: JSON.stringify({
                licenseClass: document.getElementById("licenseClass").value.trim(),
                expiresOn: document.getElementById("licenseExpiry").value,
                licenseNumber: licenseNumberInput.value.trim(),
                fullName: licenseFullNameInput.value.trim(),
                dateOfBirth: licenseDateOfBirthInput.value,
                frontImageUrl,
                backImageUrl,
            }),
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            setMessage(driverLicenseMessage, result.message || "Gửi xác minh thất bại.", "error");
            submitDriverLicenseButton.disabled = false;
            renderDriverLicenseStatus({ status: "Rejected" });
            return;
        }

        setMessage(driverLicenseMessage, result.message || "Hồ sơ đã được gửi để xét duyệt.", "success");
        fillDriverLicenseForm(result.verification);
    } catch (error) {
        setMessage(driverLicenseMessage, error.message || "Không thể kết nối đến máy chủ.", "error");
        submitDriverLicenseButton.disabled = false;
        renderDriverLicenseStatus({ status: "NotSubmitted" });
        console.error(error);
    }
});

async function loadProfile() {
    if (!getToken()) {
        setMessage(message, "Bạn cần đăng nhập trước.", "error");
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/user/me`, {
            headers: { Authorization: `Bearer ${getToken()}` },
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            setMessage(message, result.message || "Không thể tải hồ sơ.", "error");
            return;
        }

        originalProfile = result;
        fillProfileForm(result);
    } catch (error) {
        setMessage(message, "Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
}

fullNameInput.addEventListener("input", () => updatePreview());

resetButton.addEventListener("click", () => {
    if (originalProfile) {
        fillProfileForm(originalProfile);
        setMessage(message, "");
    }
    setProfileEditing(false);
});

accountForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!getToken()) {
        setMessage(message, "Bạn cần đăng nhập trước.", "error");
        return;
    }

    try {
        const avatarFile = avatarUrlInput.files?.[0];
        if (avatarFile) avatarImageUrl = await uploadImage(avatarFile);

        const profileData = {
            fullName: fullNameInput.value.trim(),
            phoneNumber: phoneNumberInput.value.trim(),
            dateOfBirth: dateOfBirthInput.value || null,
            gender: genderInput.value,
            avatarUrl: avatarImageUrl,
            address: addressInput.value.trim(),
        };
        const response = await fetch(`${API_BASE_URL}/user/me`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${getToken()}`,
            },
            body: JSON.stringify(profileData),
        });
        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
            setMessage(message, result.message || "Cập nhật hồ sơ thất bại.", "error");
            return;
        }

        setMessage(message, result.message || "Cập nhật hồ sơ thành công.", "success");
        const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
        currentUser.fullName = profileData.fullName;
        localStorage.setItem("user", JSON.stringify(currentUser));
        originalProfile = { ...originalProfile, ...profileData, email: emailInput.value };
        fillProfileForm(originalProfile);
        setProfileEditing(false);
        setMessage(message, "");
        setMessage(document.getElementById("profileSaved"), result.message || "Cập nhật hồ sơ thành công.", "success");
    } catch (error) {
        setMessage(message, error.message || "Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
});

loadProfile();
loadDriverLicenseVerification();

// Khi đổi GPLX, bỏ quyền verified ngay và gửi lại đầy đủ hồ sơ để nhân viên đối chiếu.
document.getElementById("requestLicenseUpdate")?.addEventListener("click", async () => {
    if (!(await UI.confirm("Mở lại hồ sơ sẽ cần duyệt lại trước khi đặt hoặc nhận xe.", { title: "Cập nhật giấy phép lái xe", okText: "Mở lại hồ sơ" }))) return;
    try {
        const response = await fetch(`${API_BASE_URL}/driver-license/request-update`, {
            method: "POST",
            headers: { Authorization: `Bearer ${getToken()}` },
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Không thể mở lại hồ sơ");
        await loadDriverLicenseVerification();
        setMessage(driverLicenseMessage, result.message, "success");
    } catch (error) {
        setMessage(driverLicenseMessage, error.message, "error");
    }
});
