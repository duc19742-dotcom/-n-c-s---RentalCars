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
    return formatDateTime(date);
}

function formatMoney(value) {
    return formatVnd(value);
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
                Authorization: `Bearer ${token}`,
            },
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

        returnCount.textContent = `${(printableReports = reports).length} biên bản`;

        returnList.innerHTML = `<div class="data-table-shell">
            <table class="data-table">
                <thead><tr><th>Biên bản</th><th>Booking</th><th>Khách hàng</th><th>Xe</th><th>Nhiên liệu</th><th>Phụ phí</th><th>Ngày tạo</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                <tbody>${reports
                    .map(
                        (report) => `
                    <tr>
                        <td class="cell-title">#${report.id}</td>
                        <td>#${report.bookingId}</td>
                        <td>${escapeHtml(report.customerName)}</td>
                        <td>${escapeHtml(report.carName)}</td>
                        <td>${escapeHtml(report.fuelLevel)}</td>
                        <td class="money-cell">${formatMoney((report.lateFee || 0) + (report.damageFee || 0))}</td>
                        <td>${formatDate(report.createdAt)}</td>
                        <td><span class="table-status table-status--success">Đã trả xe</span></td>
                        <td class="table-actions"><button type="button" class="table-action" data-print="${report.id}">In / PDF</button></td>
                    </tr>`,
                    )
                    .join("")}
                </tbody>
            </table>
        </div>`;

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
        note: note,
    };

    try {
        const response = await fetch(`${API_BASE_URL}/returnreports`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(reportData),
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

// In biên bản: dựng bản A4 từ dòng đã tải và mở hộp thoại in.
var printableReports = [];
document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-print]");
    if (!button) return;
    const report = printableReports.find((item) => String(item.id) === button.dataset.print);
    if (!report) return;
    printDocument({
        title: "Biên bản nhận lại xe",
        kind: `Khách trả xe cho bên cho thuê · booking #${report.bookingId}`,
        number: `BB-${report.id}`,
        rows: [
            ["Số biên bản", `#${report.id}`],
            ["Mã booking", `#${report.bookingId}`],
            ["Khách thuê", report.customerName],
            ["Xe", report.carName],
            ["Mức nhiên liệu", report.fuelLevel],
            ["Thời điểm lập", formatDateTime(report.createdAt)],
            ["Phí trả trễ", formatVnd(report.lateFee || 0)],
            ["Phí hư hỏng", formatVnd(report.damageFee || 0)],
            ["Tổng phụ phí", formatVnd((report.lateFee || 0) + (report.damageFee || 0))],
        ],
        sections: [
            ["Tình trạng xe", report.carCondition],
            ["Ghi chú", report.note],
        ],
        signatures: ["Đại diện bên cho thuê", "Khách thuê"],
    });
});
