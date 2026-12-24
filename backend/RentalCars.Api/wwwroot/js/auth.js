const loginForm = document.getElementById("loginForm");
const message = document.getElementById("message");

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

// Bị chuyển tới từ trang cần đăng nhập: nói rõ lý do.
(() => {
    const params = new URLSearchParams(window.location.search);
    if (!message || !params.get("next")) return;
    showMessage(params.get("reason") === "expired" ? "Phiên đăng nhập đã hết hạn. Đăng nhập lại để quay về trang bạn đang xem." : "Vui lòng đăng nhập để tiếp tục.", "info");
})();

keepNextLinks();
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: document.getElementById("email").value.trim(),
                password: document.getElementById("password").value.trim(),
            }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            showMessage(result.message || "Đăng nhập thất bại.", "error");
            return;
        }
        enterApp(result);
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
});
