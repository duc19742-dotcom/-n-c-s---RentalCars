const registerForm = document.getElementById("registerForm");
const message = document.getElementById("message");

registerForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const fullName = document.getElementById("fullname").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value.trim();

    const registerData = {
        fullName: fullName,
        email: email,
        password: password
    };

    try {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(registerData)
        });

        const result = await response.json();

        if (!response.ok) {
            message.textContent = result.message || "Đăng ký thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = "Đăng ký thành công";
        message.style.color = "green";

        registerForm.reset();

        setTimeout(function () {
            window.location.href = "./index.html";
        }, 1500);
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});
