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
                "Authorization": `Bearer ${token}`
            }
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

        adminUserList.innerHTML = users.map(user => `
            <article class="card user-card">
                <div class="user-card__top">
                    <img
                        src="${user.avatarUrl || "https://placehold.co/160x160/eef3f8/1f2937?text=User"}"
                        alt="${user.fullName}"
                        class="user-card__avatar"
                    />

                    <div>
                        <p class="car-card__eyebrow">User #${user.id}</p>
                        <h3>${user.fullName}</h3>
                        <p class="user-card__email">${user.email}</p>
                    </div>
                </div>

                <div class="user-card__meta">
                    <p><strong>Vai trò:</strong> ${user.role}</p>
                    <p><strong>Số điện thoại:</strong> ${user.phoneNumber || "Chưa cập nhật"}</p>
                    <p><strong>Ngày sinh:</strong> ${formatDate(user.dateOfBirth)}</p>
                    <p><strong>Giới tính:</strong> ${user.gender || "Chưa cập nhật"}</p>
                    <p><strong>Địa chỉ:</strong> ${user.address || "Chưa cập nhật"}</p>
                </div>
            </article>
        `).join("");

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