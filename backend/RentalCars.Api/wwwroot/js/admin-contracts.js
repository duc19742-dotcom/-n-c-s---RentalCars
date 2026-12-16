const createContractForm = document.getElementById("createContractForm");
const contractList = document.getElementById("contractList");
const contractCount = document.getElementById("contractCount");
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

function escapeHtml(value) {
    return String(value || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

async function loadContracts() {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/contracts`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        let contracts = [];
        const text = await response.text();

        if (text) {
            contracts = JSON.parse(text);
        }

        if (!response.ok) {
            contractList.innerHTML = `
                <div class="empty-state">
                    <h3>Không tải được hợp đồng</h3>
                    <p>Vui lòng thử lại sau.</p>
                </div>
            `;
            contractCount.textContent = "Tạm thời không khả dụng";
            message.textContent = contracts.message || "Không tải được danh sách hợp đồng";
            message.style.color = "red";
            return;
        }

        if (contracts.length === 0) {
            contractList.innerHTML = `
                <div class="empty-state">
                    <h3>Chưa có hợp đồng nào</h3>
                    <p>Khi tạo hợp đồng từ booking, dữ liệu sẽ hiển thị tại đây.</p>
                </div>
            `;
            contractCount.textContent = "0 hợp đồng";
            return;
        }

        contractCount.textContent = `${contracts.length} hợp đồng`;
        printableContracts = contracts;

        contractList.innerHTML = `<div class="data-table-shell">
            <table class="data-table">
                <thead><tr><th>Mã hợp đồng</th><th>Booking</th><th>Khách hàng</th><th>Xe thuê</th><th>Ngày tạo</th><th>Điều khoản</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                <tbody>${contracts
                    .map(
                        (contract) => `
                    <tr>
                        <td class="cell-title">${escapeHtml(contract.contractNumber)}<small>#${contract.id}</small></td>
                        <td>#${contract.bookingId}</td>
                        <td>${escapeHtml(contract.customerName)}</td>
                        <td>${escapeHtml(contract.carName)}</td>
                        <td>${formatDate(contract.createdAt)}</td>
                        <td class="truncate-cell" title="${escapeHtml(contract.terms)}">${escapeHtml(contract.terms)}</td>
                        <td><span class="table-status table-status--success">${escapeHtml(({ Active: "Hiệu lực", Draft: "Nháp", Signed: "Đã ký", Completed: "Hoàn tất", Cancelled: "Đã hủy" })[contract.status] || contract.status)}</span></td>
                        <td class="table-actions"><button type="button" class="table-action" data-print="${contract.id}">In / PDF</button></td>
                    </tr>`,
                    )
                    .join("")}
                </tbody>
            </table>
        </div>`;

        message.textContent = "";
    } catch (error) {
        contractList.innerHTML = `
            <div class="empty-state">
                <h3>Lỗi máy chủ</h3>
                <p>Hiện chưa thể tải danh sách hợp đồng.</p>
            </div>
        `;
        contractCount.textContent = "Tạm thời không khả dụng";
        message.textContent = "Không thể kết nối đến máy chủ";
        message.style.color = "red";
        console.error(error);
    }
}

createContractForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    const bookingId = Number(document.getElementById("bookingId").value);
    const terms = document.getElementById("terms").value.trim();

    if (!bookingId || bookingId <= 0) {
        message.textContent = "Booking ID không hợp lệ";
        message.style.color = "red";
        return;
    }

    if (!terms) {
        message.textContent = "Vui lòng nhập điều khoản";
        message.style.color = "red";
        return;
    }

    const contractData = {
        bookingId: bookingId,
        terms: terms,
    };

    try {
        const response = await fetch(`${API_BASE_URL}/contracts`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(contractData),
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Tạo hợp đồng thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Tạo hợp đồng thành công";
        message.style.color = "green";
        createContractForm.reset();
        loadContracts();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});

loadContracts();

// In hợp đồng: lấy dòng đã tải gần nhất, dựng bản A4 và mở hộp thoại in.
var printableContracts = [];
document.addEventListener("click", (event) => {
    const button = event.target.closest("#contractList [data-print]");
    if (!button) return;
    const contract = printableContracts.find((item) => String(item.id) === button.dataset.print);
    if (!contract) return;
    printDocument({
        title: "Hợp đồng thuê xe tự lái",
        kind: `Lập theo booking #${contract.bookingId}`,
        number: contract.contractNumber,
        rows: [
            ["Số hợp đồng", contract.contractNumber],
            ["Mã booking", `#${contract.bookingId}`],
            ["Bên thuê", contract.customerName],
            ["Xe thuê", contract.carName],
            ["Ngày lập", formatDateTime(contract.createdAt)],
            ["Trạng thái", ({ Active: "Hiệu lực", Draft: "Nháp", Signed: "Đã ký", Completed: "Hoàn tất", Cancelled: "Đã hủy" })[contract.status] || contract.status],
        ],
        sections: [["Điều khoản", contract.terms]],
    });
});
