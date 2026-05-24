const verificationList = document.getElementById("verificationList");
const message = document.getElementById("message");

function getToken() { return localStorage.getItem("token"); }
function showMessage(text, type) { message.textContent = text; message.className = `form-message form-message--${type}`; }

async function loadPendingVerifications() {
    try {
        const response = await fetch(`${API_BASE_URL}/driver-license/pending`, {
            headers: { "Authorization": `Bearer ${getToken()}` }
        });
        const result = await response.json().catch(() => []);
        if (!response.ok) { showMessage(result.message || "Không thể tải danh sách GPLX.", "error"); return; }
        if (!result.length) {
            verificationList.innerHTML = '<div class="empty-state"><h3>Không có hồ sơ chờ duyệt</h3><p>Mọi yêu cầu hiện đã được xử lý.</p></div>';
            return;
        }
        verificationList.innerHTML = result.map(item => `
            <article class="card verification-card">
                <div class="verification-card__head"><div><p class="car-card__eyebrow">Hồ sơ GPLX</p><h3>${item.fullName}</h3><p>${item.userEmail}</p></div><span class="status-badge status-badge--warning">Chờ duyệt</span></div>
                <div class="verification-card__details"><p><strong>Số GPLX:</strong> ${item.licenseNumber}</p><p><strong>Ngày sinh:</strong> ${new Date(item.dateOfBirth).toLocaleDateString("vi-VN")}</p></div>
                <div class="verification-images"><figure><img src="${item.frontImageUrl}" alt="Mặt trước GPLX"><figcaption>Mặt trước</figcaption></figure><figure><img src="${item.backImageUrl}" alt="Mặt sau GPLX"><figcaption>Mặt sau</figcaption></figure></div>
                <div class="form-actions"><button type="button" onclick="approveVerification(${item.id})">Duyệt hồ sơ</button><button type="button" class="danger" onclick="rejectVerification(${item.id})">Từ chối</button></div>
            </article>`).join("");
    } catch (error) { showMessage("Không thể kết nối đến máy chủ.", "error"); }
}

window.approveVerification = async id => {
    const response = await fetch(`${API_BASE_URL}/driver-license/${id}/approve`, { method: "PUT", headers: { "Authorization": `Bearer ${getToken()}` } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { showMessage(result.message || "Duyệt hồ sơ thất bại.", "error"); return; }
    showMessage(result.message || "Duyệt hồ sơ thành công.", "success");
    loadPendingVerifications();
};

window.rejectVerification = async id => {
    const rejectionReason = prompt("Nhập lý do từ chối hồ sơ:");
    if (rejectionReason === null) return;
    const response = await fetch(`${API_BASE_URL}/driver-license/${id}/reject`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${getToken()}` },
        body: JSON.stringify({ rejectionReason })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { showMessage(result.message || "Từ chối hồ sơ thất bại.", "error"); return; }
    showMessage(result.message || "Đã từ chối hồ sơ.", "success");
    loadPendingVerifications();
};

loadPendingVerifications();
