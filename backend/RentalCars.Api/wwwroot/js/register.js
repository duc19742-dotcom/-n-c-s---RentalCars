const registerForm = document.getElementById("registerForm");
const message = document.getElementById("message");

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                fullName: document.getElementById("fullname").value.trim(),
                email: document.getElementById("email").value.trim(),
                password: document.getElementById("password").value.trim(),
            }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            showMessage(result.message || "Đăng ký thất bại.", "error");
            return;
        }
        showMessage("Đăng ký thành công. Đang chuyển tới trang đăng nhập...", "success");
        registerForm.reset();
        setTimeout(() => {
            window.location.href = "./login.html";
        }, 1200);
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
});
