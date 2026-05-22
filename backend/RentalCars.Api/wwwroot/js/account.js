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

let originalProfile = null;

function getToken() {
    return localStorage.getItem("token");
}

function updatePreview() {
    previewName.textContent = fullNameInput.value.trim() || "Nguoi dung";
    previewEmail.textContent = emailInput.value.trim() || "email@example.com";

    const avatarUrl = avatarUrlInput.value.trim();
    avatarPreview.src = avatarUrl || "https://placehold.co/160x160/eef3f8/1f2937?text=Avatar";
}

function fillProfileForm(profile) {
    fullNameInput.value = profile.fullName || "";
    emailInput.value = profile.email || "";
    phoneNumberInput.value = profile.phoneNumber || "";
    dateOfBirthInput.value = profile.dateOfBirth ? profile.dateOfBirth.split("T")[0] : "";
    genderInput.value = profile.gender || "";
    avatarUrlInput.value = profile.avatarUrl || "";
    addressInput.value = profile.address || "";
    updatePreview();
}

async function loadProfile() {
    const token = getToken();

    if (!token) {
        message.textContent = "Ban can dang nhap truoc";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/user/me`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const text = await response.text();
        let result = {};

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Khong the tai ho so";
            message.style.color = "red";
            return;
        }

        originalProfile = result;
        fillProfileForm(result);
    } catch (error) {
        message.textContent = "Loi may chu";
        message.style.color = "red";
        console.error(error);
    }
}

fullNameInput.addEventListener("input", updatePreview);
avatarUrlInput.addEventListener("input", updatePreview);

resetButton.addEventListener("click", function () {
    if (originalProfile) {
        fillProfileForm(originalProfile);
        message.textContent = "Da dat lai theo du lieu ban dau";
        message.style.color = "#6b7280";
    }
});

accountForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const token = getToken();

    if (!token) {
        message.textContent = "Ban can dang nhap truoc";
        message.style.color = "red";
        return;
    }

    const profileData = {
        fullName: fullNameInput.value.trim(),
        phoneNumber: phoneNumberInput.value.trim(),
        dateOfBirth: dateOfBirthInput.value || null,
        gender: genderInput.value,
        avatarUrl: avatarUrlInput.value.trim(),
        address: addressInput.value.trim()
    };

    try {
        const response = await fetch(`${API_BASE_URL}/user/me`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(profileData)
        });

        const text = await response.text();
        let result = {};

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Cap nhat ho so that bai";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Cap nhat ho so thanh cong";
        message.style.color = "green";

        const currentUser = JSON.parse(localStorage.getItem("user") || "{}");
        currentUser.fullName = profileData.fullName;
        localStorage.setItem("user", JSON.stringify(currentUser));

        originalProfile = {
            ...originalProfile,
            ...profileData,
            email: emailInput.value
        };

        fillProfileForm(originalProfile);
    } catch (error) {
        message.textContent = "Loi may chu";
        message.style.color = "red";
        console.error(error);
    }
});

loadProfile();
