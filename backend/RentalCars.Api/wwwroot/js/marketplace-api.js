// Dùng chung cho các module mới: gửi JWT, đọc lỗi validation và upload file.
const Market = {
    money: (value) => formatVnd(value),
    // API trả timestamp UTC có Z; lịch thuê không có offset được hiểu là giờ Việt Nam.
    date: (value) => formatDateTime(value),
    localNow: () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 16),
    user: () => {
        try {
            return JSON.parse(localStorage.getItem("user") || "null");
        } catch {
            return null;
        }
    },
    staff: () => ["Admin", "Employee"].includes(Market.user()?.role),
    async api(path, options = {}) {
        const headers = { ...options.headers };
        if (localStorage.getItem("token")) headers.Authorization = `Bearer ${localStorage.getItem("token")}`;
        if (options.body && !(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
        const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            if (response.status === 401) {
                if (typeof goToLogin === "function") goToLogin();
                throw new Error("Vui lòng đăng nhập để tiếp tục.");
            }
            throw new Error(
                result.message ||
                    Object.values(result.errors || {})
                        .flat()
                        .join("; ") ||
                    `Không thể xử lý (${response.status})`,
            );
        }
        return result;
    },
    post(path, data = {}) {
        return Market.api(path, { method: "POST", body: JSON.stringify(data) });
    },
    put(path, data = {}) {
        return Market.api(path, { method: "PUT", body: JSON.stringify(data) });
    },
    async upload(file, privateFile = true) {
        const data = new FormData();
        data.append("file", await shrinkImage(file));
        return (await Market.api(`/uploads?isLicense=${privateFile}`, { method: "POST", body: data }))
            .imageUrl;
    },
    message(text, error = false) {
        const el = document.getElementById("marketMessage");
        if (el) {
            el.textContent = text;
            el.className = `form-message form-message--${error ? "error" : "success"}`;
        }
    },
    async run(action) {
        try {
            await action();
        } catch (error) {
            Market.message(error.message, true);
        }
    },
    status(value) {
        return (
            {
                Pending: "Chờ chủ xe duyệt",
                AwaitingDeposit: "Chờ thanh toán",
                Confirmed: "Đã xác nhận",
                InProgress: "Đang thuê",
                Completed: "Hoàn tất",
                Cancelled: "Đã hủy",
                Expired: "Hết hạn",
                AwaitingHandoverConfirmation: "Đã xác nhận · chờ khách nhận xe",
                AwaitingReturnConfirmation: "Đang thuê · chờ xác nhận trả xe",
                PendingTransfer: "Chờ chuyển",
                PendingConfirmation: "Chờ ngân hàng xác nhận",
                PartiallyPaid: "Đã trả một phần",
                Paid: "Đã nhận tiền",
                PendingRefund: "Chờ hoàn",
                PendingCustomer: "Chờ khách đồng ý",
                Voided: "Đã hủy khoản",
                Suspended: "Tạm khóa",
                Rejected: "Từ chối",
                Approved: "Đã duyệt",
                Open: "Đang xử lý",
                Resolved: "Đã giải quyết",
                Rental: "Tiền thuê",
                SecurityDeposit: "Tiền bảo đảm",
                ExtraFee: "Phí phát sinh",
                RentalCash: "Tiền thuê thu tại chỗ",
                ExtraFeeCash: "Phụ phí thu tại chỗ",
                RefundRental: "Hoàn tiền thuê",
                RefundSecurity: "Hoàn tiền bảo đảm",
                Overpayment: "Tiền chuyển thừa",
                RefundOverpayment: "Hoàn tiền chuyển thừa",
            }[value] || value
        );
    },
};
