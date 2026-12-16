const verificationList = document.getElementById("verificationList");
const message = document.getElementById("message");

function getToken() {
    return localStorage.getItem("token");
}
function showMessage(text, type) {
    message.textContent = text;
    message.className = `form-message form-message--${type}`;
}

async function loadPendingVerifications() {
    try {
        const response = await fetch(`${API_BASE_URL}/driver-license/pending`, {
            headers: { Authorization: `Bearer ${getToken()}` },
        });
        const result = await response.json().catch(() => []);
        if (!response.ok) {
            showMessage(result.message || "Không thể tải danh sách GPLX.", "error");
            return;
        }
        if (!result.length) {
            verificationList.innerHTML =
                '<div class="empty-state"><h3>Không có hồ sơ chờ duyệt</h3><p>Mọi yêu cầu hiện đã được xử lý.</p></div>';
            return;
        }
        verificationList.innerHTML = result
            .map(
                (item) => `
            <article class="card verification-card">
                <div class="verification-card__head"><div><p class="car-card__eyebrow">Hồ sơ GPLX</p><h3>${escapeText(item.fullName)}</h3><p>${escapeText(item.userEmail)}</p><p data-risk-user="${Number(item.userId) || 0}"></p></div><span class="status-badge status-badge--warning">Chờ duyệt</span></div>
                <div class="verification-card__details"><p><strong>Số GPLX:</strong> ${escapeText(item.licenseNumber)} · Hạng ${escapeText(item.licenseClass)} · Hạn ${item.expiresOn ? new Date(item.expiresOn).toLocaleDateString("vi-VN") : "Chưa cập nhật"}</p><p><strong>Ngày sinh:</strong> ${new Date(item.dateOfBirth).toLocaleDateString("vi-VN")}</p></div>
                <div class="verification-images"><figure><img data-private-image="${escapeText(item.frontImageUrl)}" alt="Mặt trước GPLX"><figcaption>Mặt trước</figcaption></figure><figure><img data-private-image="${escapeText(item.backImageUrl)}" alt="Mặt sau GPLX"><figcaption>Mặt sau</figcaption></figure></div>
                <div class="form-actions"><button type="button" onclick="approveVerification(${item.id})">Duyệt hồ sơ</button><button type="button" class="danger" onclick="rejectVerification(${item.id})">Từ chối</button></div>
            </article>`,
            )
            .join("");
        verificationList
            .querySelectorAll("[data-private-image]")
            .forEach((image) => loadPrivateImage(image, image.dataset.privateImage));
        // Cảnh báo ảnh/số GPLX trùng với tài khoản khác (risk-labels.js).
        if (typeof loadRiskBadges === "function") loadRiskBadges(verificationList);
    } catch (error) {
        showMessage("Không thể kết nối đến máy chủ.", "error");
    }
}

window.approveVerification = async (id) => {
    const data = await UI.form("Duyệt giấy phép lái xe", [
        { name: "seats", label: "Cho phép thuê xe tối đa bao nhiêu chỗ?", type: "select", required: true, value: "7",
          options: [["4", "4 chỗ"], ["5", "5 chỗ"], ["7", "7 chỗ"], ["9", "9 chỗ"], ["2", "2 chỗ"]],
          hint: "Đối chiếu hạng và điều kiện ghi trên GPLX thực tế." },
    ], { okText: "Duyệt hồ sơ" });
    const approvedMaxSeats = Number(data?.seats);
    if (!approvedMaxSeats) return;
    const response = await fetch(`${API_BASE_URL}/driver-license/${id}/approve`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
        body: JSON.stringify({ approvedMaxSeats }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        showMessage(result.message || "Duyệt hồ sơ thất bại.", "error");
        return;
    }
    showMessage(result.message || "Duyệt hồ sơ thành công.", "success");
    loadPendingVerifications();
};

window.rejectVerification = async (id) => {
    const rejectionReason = await UI.prompt("Lý do từ chối (khách sẽ thấy nội dung này)", { title: "Từ chối hồ sơ GPLX", multiline: true, danger: true, okText: "Từ chối" });
    if (rejectionReason === null) return;
    const response = await fetch(`${API_BASE_URL}/driver-license/${id}/reject`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
        body: JSON.stringify({ rejectionReason }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        showMessage(result.message || "Từ chối hồ sơ thất bại.", "error");
        return;
    }
    showMessage(result.message || "Đã từ chối hồ sơ.", "success");
    loadPendingVerifications();
};

loadPendingVerifications();
