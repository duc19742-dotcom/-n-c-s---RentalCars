const createHandoverForm = document.getElementById("createHandoverForm");
const handoverList = document.getElementById("handoverList");
const handoverCount = document.getElementById("handoverCount");
const message = document.getElementById("message");

function getToken() {
    return localStorage.getItem("token");
}

function formatDate(dateValue) {
    if (!dateValue) {
        return "Chưa cập nhật";
    }

    const date = new Date(dateValue);
    return date.toLocaleString("vi-VN");
}

function escapeHtml(value) {
    return String(value || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

async function loadHandoverReports() {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/handoverreports`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        let reports = [];
        const text = await response.text();

        if (text) {
            reports = JSON.parse(text);
        }

        if (!response.ok) {
            handoverList.innerHTML = `
                <div class="empty-state">
                    <h3>Không tải được biên bản</h3>
                    <p>Vui lòng thử lại sau.</p>
                </div>
            `;
            handoverCount.textContent = "Tạm thời không khả dụng";
            message.textContent = reports.message || "Không tải được danh sách biên bản bàn giao";
            message.style.color = "red";
            return;
        }

        if (reports.length === 0) {
            handoverList.innerHTML = `
                <div class="empty-state">
                    <h3>Chưa có biên bản bàn giao nào</h3>
                    <p>Khi tạo biên bản từ booking, dữ liệu sẽ hiển thị tại đây.</p>
                </div>
            `;
            handoverCount.textContent = "0 biên bản";
            return;
        }

        handoverCount.textContent = `${reports.length} biên bản`;

        handoverList.innerHTML = reports.map(report => `
            <article class="card handover-card">
                <div class="handover-card__top">
                    <div>
                        <p class="car-card__eyebrow">Biên bản #${report.id}</p>
                        <h3>Booking #${report.bookingId}</h3>
                    </div>

                    <span class="status-badge status-badge--available">
                        Đã bàn giao
                    </span>
                </div>

                <div class="handover-card__meta">
                    <p><strong>Khách hàng:</strong> ${escapeHtml(report.customerName)}</p>
                    <p><strong>Xe:</strong> ${escapeHtml(report.carName)}</p>
                    <p><strong>Mức nhiên liệu:</strong> ${escapeHtml(report.fuelLevel)}</p>
                    <p><strong>Ngày tạo:</strong> ${formatDate(report.createdAt)}</p>
                </div>

                <div class="handover-card__section">
                    <strong>Tình trạng xe</strong>
                    <p>${escapeHtml(report.carCondition)}</p>
                </div>

                <div class="handover-card__section">
                    <strong>Ghi chú</strong>
                    <p>${escapeHtml(report.note) || "Không có ghi chú"}</p>
                </div>
            </article>
        `).join("");

        message.textContent = "";
    } catch (error) {
        handoverList.innerHTML = `
            <div class="empty-state">
                <h3>Lỗi máy chủ</h3>
                <p>Hiện chưa thể tải biên bản bàn giao.</p>
            </div>
        `;
        handoverCount.textContent = "Tạm thời không khả dụng";
        message.textContent = "Không thể kết nối đến máy chủ";
        message.style.color = "red";
        console.error(error);
    }
}

createHandoverForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    const bookingId = Number(document.getElementById("bookingId").value);
    const fuelLevel = document.getElementById("fuelLevel").value.trim();
    const carCondition = document.getElementById("carCondition").value.trim();
    const note = document.getElementById("note").value.trim();

    if (!bookingId || bookingId <= 0) {
        message.textContent = "Booking ID không hợp lệ";
        message.style.color = "red";
        return;
    }

    if (!fuelLevel) {
        message.textContent = "Vui lòng nhập mức nhiên liệu";
        message.style.color = "red";
        return;
    }

    if (!carCondition) {
        message.textContent = "Vui lòng nhập tình trạng xe";
        message.style.color = "red";
        return;
    }

    const reportData = {
        bookingId: bookingId,
        fuelLevel: fuelLevel,
        carCondition: carCondition,
        note: note
    };

    try {
        const response = await fetch(`${API_BASE_URL}/handoverreports`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(reportData)
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Tạo biên bản bàn giao thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Tạo biên bản bàn giao thành công";
        message.style.color = "green";
        createHandoverForm.reset();
        loadHandoverReports();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});

loadHandoverReports();