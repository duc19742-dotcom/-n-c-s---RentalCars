const createReturnForm = document.getElementById("createReturnForm");
const returnList = document.getElementById("returnList");
const returnCount = document.getElementById("returnCount");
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

function formatMoney(value) {
    return Number(value || 0).toLocaleString("vi-VN");
}

function escapeHtml(value) {
    return String(value || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

async function loadReturnReports() {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/returnreports`, {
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
            returnList.innerHTML = `
                <div class="empty-state">
                    <h3>Không tải được biên bản trả xe</h3>
                    <p>Vui lòng thử lại sau.</p>
                </div>
            `;
            returnCount.textContent = "Tạm thời không khả dụng";
            message.textContent = reports.message || "Không tải được danh sách biên bản trả xe";
            message.style.color = "red";
            return;
        }

        if (reports.length === 0) {
            returnList.innerHTML = `
                <div class="empty-state">
                    <h3>Chưa có biên bản trả xe nào</h3>
                    <p>Khi tạo biên bản trả xe, dữ liệu sẽ hiển thị tại đây.</p>
                </div>
            `;
            returnCount.textContent = "0 biên bản";
            return;
        }

        returnCount.textContent = `${reports.length} biên bản`;

        returnList.innerHTML = reports.map(report => `
            <article class="card return-card">
                <div class="return-card__top">
                    <div>
                        <p class="car-card__eyebrow">Biên bản #${report.id}</p>
                        <h3>Booking #${report.bookingId}</h3>
                    </div>

                    <span class="status-badge status-badge--available">
                        Đã trả xe
                    </span>
                </div>

                <div class="return-card__meta">
                    <p><strong>Khách hàng:</strong> ${escapeHtml(report.customerName)}</p>
                    <p><strong>Xe:</strong> ${escapeHtml(report.carName)}</p>
                    <p><strong>Mức nhiên liệu:</strong> ${escapeHtml(report.fuelLevel)}</p>
                    <p><strong>Ngày tạo:</strong> ${formatDate(report.createdAt)}</p>
                </div>

                <div class="return-card__fees">
                    <div class="fee-box">
                        <span>Phí trả trễ</span>
                        <strong>${formatMoney(report.lateFee)} VND</strong>
                    </div>
                    <div class="fee-box">
                        <span>Phí hư hỏng</span>
                        <strong>${formatMoney(report.damageFee)} VND</strong>
                    </div>
                </div>

                <div class="return-card__section">
                    <strong>Tình trạng xe</strong>
                    <p>${escapeHtml(report.carCondition)}</p>
                </div>

                <div class="return-card__section">
                    <strong>Ghi chú</strong>
                    <p>${escapeHtml(report.note) || "Không có ghi chú"}</p>
                </div>
            </article>
        `).join("");

        message.textContent = "";
    } catch (error) {
        returnList.innerHTML = `
            <div class="empty-state">
                <h3>Lỗi máy chủ</h3>
                <p>Hiện chưa thể tải biên bản trả xe.</p>
            </div>
        `;
        returnCount.textContent = "Tạm thời không khả dụng";
        message.textContent = "Không thể kết nối đến máy chủ";
        message.style.color = "red";
        console.error(error);
    }
}

createReturnForm.addEventListener("submit", async function (event) {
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
    const lateFee = Number(document.getElementById("lateFee").value || 0);
    const damageFee = Number(document.getElementById("damageFee").value || 0);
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

    if (lateFee < 0 || damageFee < 0) {
        message.textContent = "Phụ phí không được nhỏ hơn 0";
        message.style.color = "red";
        return;
    }

    const reportData = {
        bookingId: bookingId,
        fuelLevel: fuelLevel,
        carCondition: carCondition,
        lateFee: lateFee,
        damageFee: damageFee,
        note: note
    };

    try {
        const response = await fetch(`${API_BASE_URL}/returnreports`, {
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
            message.textContent = result.message || "Tạo biên bản trả xe thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Tạo biên bản trả xe thành công";
        message.style.color = "green";
        createReturnForm.reset();
        document.getElementById("lateFee").value = 0;
        document.getElementById("damageFee").value = 0;
        loadReturnReports();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});

loadReturnReports();