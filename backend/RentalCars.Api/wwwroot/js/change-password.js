const changePasswordForm = document.getElementById("changePasswordForm");
const message = document.getElementById("message");

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

changePasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const token = localStorage.getItem("token");
    if (!token) {
        showMessage("Bạn cần đăng nhập trước.", "error");
        return;
    }
    const currentPassword = document.getElementById("currentPassword").value.trim();
    const newPassword = document.getElementById("newPassword").value.trim();
    const confirmPassword = document.getElementById("confirmNewPassword").value.trim();
    if (newPassword !== confirmPassword) {
        showMessage("Xác nhận mật khẩu mới không khớp.", "error");
        return;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/auth/change-password`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
            body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            showMessage(result.message || "Đổi mật khẩu thất bại.", "error");
            return;
        }
        showMessage(result.message || "Đổi mật khẩu thành công.", "success");
        changePasswordForm.reset();
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
});
