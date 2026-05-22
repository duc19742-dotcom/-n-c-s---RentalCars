const forgotPasswordForm = document.getElementById("forgotPasswordForm");
const sendOtpButton = document.getElementById("sendOtpButton");
const otpSection = document.getElementById("otpSection");
const message = document.getElementById("message");

let sentEmail = "";

sendOtpButton.addEventListener("click", async function () {
    const email = document.getElementById("email").value.trim();

    if (!email) {
        message.textContent = "Vui lòng nhập email";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/auth/send-forgot-password-otp`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email: email })
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Gửi mã OTP thất bại";
            message.style.color = "red";
            return;
        }

        sentEmail = email;
        otpSection.style.display = "block";
        message.textContent = result.message || "Mã OTP đã được gửi về email";
        message.style.color = "green";
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});

forgotPasswordForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const otpCode = document.getElementById("otpCode").value.trim();
    const newPassword = document.getElementById("newPassword").value.trim();
    const confirmPassword = document.getElementById("confirmPassword").value.trim();

    if (!sentEmail) {
        message.textContent = "Bạn cần gửi mã OTP trước";
        message.style.color = "red";
        return;
    }

    if (email !== sentEmail) {
        message.textContent = "Email đã thay đổi. Vui lòng gửi lại mã OTP";
        message.style.color = "red";
        return;
    }

    if (!otpCode) {
        message.textContent = "Vui lòng nhập mã OTP";
        message.style.color = "red";
        return;
    }

    if (newPassword.length < 6) {
        message.textContent = "Mật khẩu mới phải có ít nhất 6 ký tự";
        message.style.color = "red";
        return;
    }

    if (newPassword !== confirmPassword) {
        message.textContent = "Mật khẩu mới và xác nhận mật khẩu không khớp";
        message.style.color = "red";
        return;
    }

    const resetPasswordData = {
        email: email,
        otpCode: otpCode,
        newPassword: newPassword,
        confirmPassword: confirmPassword
    };

    try {
        const response = await fetch(`${API_BASE_URL}/auth/reset-password-with-otp`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(resetPasswordData)
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Đặt lại mật khẩu thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Đổi mật khẩu thành công";
        message.style.color = "green";
        forgotPasswordForm.reset();
        otpSection.style.display = "none";
        sentEmail = "";

        setTimeout(function () {
            window.location.href = "./index.html";
        }, 1500);
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});