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
        localStorage.setItem("token", result.token);
        localStorage.setItem("user", JSON.stringify(result.user));
        showMessage("Đăng nhập thành công.", "success");
        // Mỗi vai trò vào thẳng nơi làm việc chính của mình.
        const home = { Admin: "./admin-dashboard.html", Employee: "./staff-today.html" }[result.user?.role] || "./cars.html";
        // Vào từ một trang cần đăng nhập thì quay lại đúng trang đó.
        window.location.href = safeNextPage(new URLSearchParams(window.location.search).get("next")) || home;
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
});
