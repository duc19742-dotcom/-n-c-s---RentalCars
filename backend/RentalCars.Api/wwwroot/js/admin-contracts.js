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
                "Authorization": `Bearer ${token}`
            }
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

        contractList.innerHTML = contracts.map(contract => `
            <article class="card contract-card">
                <div class="contract-card__top">
                    <div>
                        <p class="car-card__eyebrow">Hợp đồng #${contract.id}</p>
                        <h3>${escapeHtml(contract.contractNumber)}</h3>
                    </div>

                    <span class="status-badge status-badge--available">
                        ${escapeHtml(contract.status)}
                    </span>
                </div>

                <div class="contract-card__meta">
                    <p><strong>Booking ID:</strong> ${contract.bookingId}</p>
                    <p><strong>Khách hàng:</strong> ${escapeHtml(contract.customerName)}</p>
                    <p><strong>Xe:</strong> ${escapeHtml(contract.carName)}</p>
                    <p><strong>Ngày tạo:</strong> ${formatDate(contract.createdAt)}</p>
                </div>

                <div class="contract-card__terms">
                    <strong>Điều khoản</strong>
                    <p>${escapeHtml(contract.terms)}</p>
                </div>
            </article>
        `).join("");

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
        terms: terms
    };

    try {
        const response = await fetch(`${API_BASE_URL}/contracts`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(contractData)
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