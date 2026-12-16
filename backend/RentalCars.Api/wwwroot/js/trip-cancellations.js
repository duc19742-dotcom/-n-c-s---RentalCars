// Tài khoản nhận hoàn, yêu cầu hủy và báo không đến nhận đều cần kiểm tra lại tại backend.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(
    ["refund-account", "no-show", "cancel", "approve-cancel", "reject-cancel"],
    async (action, id, context) => {
        let note, reference;
        switch (action) {
            case "refund-account": {
                const data = await UI.form("Tài khoản nhận hoàn tiền", [
                    { name: "bankName", label: "Ngân hàng", required: true, placeholder: "Ví dụ: MB Bank" },
                    { name: "account", label: "Số tài khoản", required: true, pattern: "[0-9]{6,30}" },
                    { name: "holder", label: "Tên chủ tài khoản", required: true, placeholder: "Viết hoa, không dấu" },
                ], { okText: "Lưu tài khoản" });
                if (!data) return false;
                await Market.put(`/rental-bookings/${context.bookingId}/refund-account`, data);
                break;
            }
            case "no-show":
                note = await UI.prompt("Thông tin đã liên hệ và bằng chứng khách chưa đến nhận", { title: "Báo khách không đến nhận xe", multiline: true, danger: true, okText: "Gửi báo cáo" });
                if (!note) return false;
                await Market.post(`/rental-bookings/${context.bookingId}/no-show`, { reason: note });
                break;
            case "cancel":
                note = await UI.prompt("Lý do hủy chuyến", { title: "Hủy chuyến", multiline: true, danger: true, okText: "Gửi yêu cầu hủy" });
                if (!note) return false;
                await Market.post(`/rental-bookings/${context.bookingId}/cancellation`, { reason: note });
                break;
            case "approve-cancel":
            case "reject-cancel":
                note = await UI.prompt("Ghi chú xử lý", { title: action === "approve-cancel" ? "Duyệt yêu cầu hủy" : "Từ chối yêu cầu hủy", multiline: true, required: false, danger: action === "reject-cancel" });
                if (note === null) return false;
                await Market.post(`/rental-bookings/${context.bookingId}/cancellation/review`, {
                    approve: action === "approve-cancel",
                    note,
                });
                break;
        }
        return true;
    },
);
