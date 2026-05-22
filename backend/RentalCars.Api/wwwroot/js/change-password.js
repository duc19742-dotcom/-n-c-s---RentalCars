const changePasswordForm = document.getElementById("changePasswordForm");
const message = document.getElementById("message");

changePasswordForm.addEventListener("submit", async function (event){
    event.preventDefault();

    const token = localStorage.getItem("token");

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    const currentPassword = document.getElementById("currentPassword").value.trim();
    const newPassword = document.getElementById("newPassword").value.trim();
    const confirmNewPassword = document.getElementById("confirmNewPassword").value.trim();

    if (newPassword !== confirmNewPassword) {
        message.textContent = "Mật khẩu mới và mật khẩu xác nhận không khớp";
        message.style.color = "red";
        return;
    }

    const changePasswordData = {
        currentPassword: currentPassword,
        newPassword: newPassword,
        confirmPassword: confirmNewPassword
    };

    try {
        const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(changePasswordData)
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Đổi mật khẩu thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = "Đổi mật khẩu thành công";
        message.style.color = "green";
        changePasswordForm.reset();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});