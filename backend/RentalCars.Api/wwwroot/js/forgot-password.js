const forgotPasswordForm = document.getElementById("forgotPasswordForm");
const sendOtpButton = document.getElementById("sendOtpButton");
const otpSection = document.getElementById("otpSection");
const message = document.getElementById("message");
let sentEmail = "";

function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

sendOtpButton.addEventListener("click", async () => {
    const email = document.getElementById("email").value.trim();
    if (!email) {
        showMessage("Vui lòng nhập email.", "error");
        return;
    }
    sendOtpButton.disabled = true;
    try {
        const response = await fetch(`${API_BASE_URL}/auth/send-forgot-password-otp`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            showMessage(result.message || "Gửi mã OTP thất bại.", "error");
            return;
        }
        sentEmail = email;
        otpSection.hidden = false;
        sendOtpButton.textContent = "Gửi lại mã";
        sendOtpButton.classList.add("secondary");
        document.getElementById("otpCode").focus();
        showMessage(result.message || "Mã OTP đã được gửi về email.", "success");
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    } finally {
        sendOtpButton.disabled = false;
    }
});

forgotPasswordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("email").value.trim();
    const otpCode = document.getElementById("otpCode").value.trim();
    const newPassword = document.getElementById("newPassword").value.trim();
    const confirmPassword = document.getElementById("confirmPassword").value.trim();
    if (!sentEmail) {
        showMessage("Bạn cần gửi mã OTP trước.", "error");
        return;
    }
    if (email !== sentEmail) {
        showMessage("Email đã thay đổi. Vui lòng gửi lại mã OTP.", "error");
        return;
    }
    if (!otpCode) {
        showMessage("Vui lòng nhập mã OTP.", "error");
        return;
    }
    if (newPassword.length < 6) {
        showMessage("Mật khẩu mới phải có ít nhất 6 ký tự.", "error");
        return;
    }
    if (newPassword !== confirmPassword) {
        showMessage("Xác nhận mật khẩu không khớp.", "error");
        return;
    }
    try {
        const response = await fetch(`${API_BASE_URL}/auth/reset-password-with-otp`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email, otpCode, newPassword, confirmPassword }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            showMessage(result.message || "Đặt lại mật khẩu thất bại.", "error");
            return;
        }
        showMessage(result.message || "Đổi mật khẩu thành công.", "success");
        forgotPasswordForm.reset();
        otpSection.hidden = true;
        sentEmail = "";
        setTimeout(() => {
            window.location.href = "./login.html";
        }, 1200);
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
        console.error(error);
    }
});
