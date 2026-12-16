const adminUserList = document.getElementById("adminUserList");
const userCount = document.getElementById("userCount");
const message = document.getElementById("message");

function getToken() {
    return localStorage.getItem("token");
}

function formatDate(dateValue) {
    if (!dateValue) {
        return "Chưa cập nhật";
    }

    const date = new Date(dateValue);
    return date.toLocaleDateString("vi-VN");
}

async function loadUsers() {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/admin/users`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        let users = [];
        const text = await response.text();

        if (text) {
            users = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = users.message || "Không tải được danh sách người dùng";
            message.style.color = "red";
            return;
        }

        if (users.length === 0) {
            adminUserList.innerHTML = `
                <div class="empty-state">
                    <h3>Chưa có người dùng nào</h3>
                    <p>Khi có tài khoản đăng ký, danh sách sẽ hiển thị tại đây.</p>
                </div>
            `;
            userCount.textContent = "0 người dùng";
            return;
        }

        userCount.textContent = `${users.length} người dùng`;

        adminUserList.innerHTML = `
            <div class="data-table-shell">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>STT</th>
                            <th>Khách hàng</th>
                            <th>Ngày sinh</th>
                            <th>Giới tính</th>
                            <th>Số điện thoại</th>
                            <th>Email</th>
                            <th>Địa chỉ</th>
                            <th>Vai trò</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${users
                            .map(
                                (user, index) => `
                            <tr>
                                <td>${index + 1}</td>
                                <td>
                                    <div class="person-cell">
                                        <img src="${safeImageUrl(user.avatarUrl) || "./images/avatar-placeholder.svg"}" alt="${escapeText(user.fullName)}">
                                        <span class="cell-title">${escapeText(user.fullName)}</span>
                                    </div>
                                </td>
                                <td>${formatDate(user.dateOfBirth)}</td>
                                <td>${escapeText(user.gender) || "Chưa cập nhật"}</td>
                                <td>${escapeText(user.phoneNumber) || "Chưa cập nhật"}</td>
                                <td>${escapeText(user.email)}</td>
                                <td>${escapeText(user.address) || "Chưa cập nhật"}</td>
                                <td><span class="table-status ${user.role === "Admin" ? "table-status--danger" : user.role === "Employee" ? "table-status--warning" : "table-status--success"}">${escapeText(getRoleLabel(user.role))}</span></td>
                            </tr>
                        `,
                            )
                            .join("")}
                    </tbody>
                </table>
            </div>`;

        message.textContent = "";
    } catch (error) {
        adminUserList.innerHTML = `
            <div class="empty-state">
                <h3>Lỗi máy chủ</h3>
                <p>Hiện chưa thể tải dữ liệu người dùng.</p>
            </div>
        `;
        userCount.textContent = "Tạm thời không khả dụng";
        message.textContent = "Không thể kết nối đến máy chủ";
        message.style.color = "red";
        console.error(error);
    }
}

loadUsers();
