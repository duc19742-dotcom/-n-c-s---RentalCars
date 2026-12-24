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
    // Chuyến đã qua giờ hẹn mà chưa sang bước sau: đã xác nhận nhưng chưa giao xe, hoặc đang thuê nhưng chưa trả xe.
    // Trạng thái vẫn giữ nguyên (sàn không tự hủy), nên giao diện phải báo rõ để hai bên xử lý.
    // Đã có yêu cầu hủy / báo khách không đến đang chờ sàn thì coi như đã có người xử lý, không báo trễ nữa.
    late(b, now = Date.now()) {
        if ((b?.cancellations || []).some((c) => c.status === "Pending")) return null;
        const kind = b?.status === "Confirmed" ? "pickup" : b?.status === "InProgress" ? "return" : "";
        const due = kind && toVietnamDate(kind === "pickup" ? b.startDate : b.endDate);
        if (!due || due.getTime() > now) return null;
        const minutes = Math.floor((now - due.getTime()) / 60000);
        const span = minutes >= 1440 ? `${Math.floor(minutes / 1440)} ngày` : minutes >= 60 ? `${Math.floor(minutes / 60)} giờ` : `${Math.max(1, minutes)} phút`;
        return { kind, span };
    },
    async api(path, options = {}) {
        const headers = { ...options.headers };
        if (localStorage.getItem("token")) headers.Authorization = `Bearer ${localStorage.getItem("token")}`;
        if (options.body && !(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
        const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
            if (response.status === 401) {
                // soft: phần phụ của trang công khai (ví dụ xe yêu thích) không được đẩy khách sang trang đăng nhập.
                if (!options.soft && typeof goToLogin === "function") goToLogin();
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
    // Trạng thái hồ sơ chủ xe và tin đăng: bên duyệt là sàn, không phải chủ xe.
    approval: (value) => (value === "Pending" ? "Chờ sàn duyệt" : Market.status(value)),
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
