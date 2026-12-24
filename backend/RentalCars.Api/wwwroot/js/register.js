const registerForm = document.getElementById("registerForm");
const message = document.getElementById("message");

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

const send = async (path, data) => {
    const response = await fetch(`${API_BASE_URL}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
    return { ok: response.ok, result: await response.json().catch(() => ({})) };
};

keepNextLinks();
registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value.trim();
    try {
        const created = await send("/auth/register", { fullName: document.getElementById("fullname").value.trim(), email, password });
        if (!created.ok) {
            const errors = Object.values(created.result.errors || {}).flat().join(" ");
            showMessage(created.result.message || errors || "Chưa tạo được tài khoản.", "error");
            return;
        }
        // Tạo xong thì đăng nhập luôn, khách không phải nhập lại.
        const login = await send("/auth/login", { email, password });
        if (login.ok) enterApp(login.result);
        else window.location.href = "./login.html";
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
});
