const createEmployeeForm = document.getElementById("createEmployeeForm");
const employeeList = document.getElementById("employeeList");
const employeeCount = document.getElementById("employeeCount");
const message = document.getElementById("message");

function getToken() {
    return localStorage.getItem("token");
}

function escapeHtml(value) {
    return String(value || "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

async function loadEmployees() {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/admin/employees`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        let employees = [];
        const text = await response.text();

        if (text) {
            employees = JSON.parse(text);
        }

        if (!response.ok) {
            employeeList.innerHTML = `
                <div class="empty-state">
                    <h3>Không tải được danh sách nhân viên</h3>
                    <p>Vui lòng thử lại sau.</p>
                </div>
            `;
            employeeCount.textContent = "Tạm thời không khả dụng";
            message.textContent = employees.message || "Không tải được dữ liệu nhân viên";
            message.style.color = "red";
            return;
        }

        if (employees.length === 0) {
            employeeList.innerHTML = `
                <div class="empty-state">
                    <h3>Chưa có nhân viên nào</h3>
                    <p>Khi tạo tài khoản nhân viên, danh sách sẽ hiển thị tại đây.</p>
                </div>
            `;
            employeeCount.textContent = "0 nhân viên";
            return;
        }

        employeeCount.textContent = `${employees.length} nhân viên`;

        employeeList.innerHTML = `
            <div class="data-table-shell">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>STT</th>
                            <th>Họ và tên</th>
                            <th>Giới tính</th>
                            <th>Số điện thoại</th>
                            <th>Email</th>
                            <th>Địa chỉ</th>
                            <th>Trạng thái</th>
                            <th>Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${employees
                            .map(
                                (employee, index) => `
                            <tr>
                                <td>${index + 1}</td>
                                <td class="cell-title">${escapeHtml(employee.fullName)}</td>
                                <td>${escapeHtml(employee.gender) || "Chưa cập nhật"}</td>
                                <td>${escapeHtml(employee.phoneNumber) || "Chưa cập nhật"}</td>
                                <td>${escapeHtml(employee.email)}</td>
                                <td>${escapeHtml(employee.address) || "Chưa cập nhật"}</td>
                                <td><span class="table-status table-status--success">Hoạt động</span></td>
                                <td>
                                    <button type="button" class="icon-button icon-button--danger"
                                        title="Xóa nhân viên"
                                        data-employee-id="${employee.id}" data-employee-name="${escapeHtml(employee.fullName)}">Xóa</button>
                                </td>
                            </tr>
                        `,
                            )
                            .join("")}
                    </tbody>
                </table>
            </div>`;

        message.textContent = "";
    } catch (error) {
        employeeList.innerHTML = `
            <div class="empty-state">
                <h3>Lỗi máy chủ</h3>
                <p>Hiện chưa thể tải danh sách nhân viên.</p>
            </div>
        `;
        employeeCount.textContent = "Tạm thời không khả dụng";
        message.textContent = "Không thể kết nối đến máy chủ";
        message.style.color = "red";
        console.error(error);
    }
}

createEmployeeForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    const employeeData = {
        fullName: document.getElementById("fullName").value.trim(),
        email: document.getElementById("email").value.trim(),
        password: document.getElementById("password").value.trim(),
        phoneNumber: document.getElementById("phoneNumber").value.trim(),
        gender: document.getElementById("gender").value,
        address: document.getElementById("address").value.trim(),
    };

    if (!employeeData.fullName) {
        message.textContent = "Vui lòng nhập họ tên";
        message.style.color = "red";
        return;
    }

    if (!employeeData.email) {
        message.textContent = "Vui lòng nhập email";
        message.style.color = "red";
        return;
    }

    if (employeeData.password.length < 6) {
        message.textContent = "Mật khẩu phải có ít nhất 6 ký tự";
        message.style.color = "red";
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/admin/employees`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(employeeData),
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Tạo nhân viên thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Tạo nhân viên thành công";
        message.style.color = "green";
        createEmployeeForm.reset();
        loadEmployees();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
});

window.deleteEmployee = async function (id, fullName) {
    const token = getToken();

    if (!token) {
        message.textContent = "Bạn cần đăng nhập trước";
        message.style.color = "red";
        return;
    }

    const confirmed = await UI.confirm(`Tài khoản nhân viên "${fullName}" sẽ bị xóa.`, { title: "Xóa nhân viên", okText: "Xóa", danger: true });

    if (!confirmed) {
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/admin/employees/${id}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${token}`,
            },
        });

        let result = {};
        const text = await response.text();

        if (text) {
            result = JSON.parse(text);
        }

        if (!response.ok) {
            message.textContent = result.message || "Xóa nhân viên thất bại";
            message.style.color = "red";
            return;
        }

        message.textContent = result.message || "Xóa nhân viên thành công";
        message.style.color = "green";
        loadEmployees();
    } catch (error) {
        message.textContent = "Lỗi máy chủ";
        message.style.color = "red";
        console.error(error);
    }
};

loadEmployees();

employeeList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-employee-id]");
    if (button) deleteEmployee(Number(button.dataset.employeeId), button.dataset.employeeName);
});
