// Tài khoản nhận hoàn, yêu cầu hủy và báo không đến nhận đều cần kiểm tra lại tại backend.
async function askRefundAccount(bookingId, message = "") {
    const last = await Market.api("/rental-bookings/refund-account/last").catch(() => null);
    const data = await UI.form("Tài khoản nhận hoàn tiền", [
        { name: "bankName", label: "Ngân hàng", required: true, placeholder: "Ví dụ: MB Bank", value: last?.bankName },
        { name: "account", label: "Số tài khoản", required: true, pattern: "[0-9]{6,30}", value: last?.account },
        { name: "holder", label: "Tên chủ tài khoản", required: true, placeholder: "Viết hoa, không dấu", value: last?.holder },
    ], { okText: "Lưu tài khoản", cancelText: "Để sau", message });
    if (!data) return false;
    await Market.put(`/rental-bookings/${bookingId}/refund-account`, data);
    return true;
}
// Câu giải thích tiền hoàn, hiện trước khi người dùng bấm hủy.
function cancelMessage(preview, byCustomer) {
    if (preview.needsReview) return "Khoản bạn vừa chuyển đang chờ đối soát. Nhân viên xử lý xong sẽ báo số tiền hoàn.";
    if (!Number(preview.paid)) return byCustomer ? "Bạn chưa thanh toán nên hủy không mất phí." : "Khách chưa thanh toán nên không phát sinh tiền hoàn.";
    if (!byCustomer) return `Khách được hoàn đủ ${Market.money(preview.refund)}. Hủy nhiều chuyến làm giảm tỷ lệ nhận đơn hiển thị trên trang xe.`;
    return `${preview.explanation} Bạn đã trả ${Market.money(preview.paid)}, phí hủy ${Market.money(preview.fee)}, được hoàn ${Market.money(preview.refund)}.`;
}
// Hủy chuyến: cho xem trước phí và tiền hoàn, chọn lý do, rồi hệ thống xử lý ngay.
async function cancelTrip({ bookingId, booking }) {
    const preview = await Market.api(`/rental-bookings/${bookingId}/cancellation/preview`);
    if (!preview.allowed) throw new Error("Chuyến này không hủy được nữa. Hãy tải lại trang để xem trạng thái mới.");
    const byCustomer = Market.user()?.id === booking.userId;
    const reasons = byCustomer ? ["Thay đổi kế hoạch", "Đặt nhầm ngày hoặc nhầm xe", "Tìm được xe phù hợp hơn", "Chủ xe đề nghị hủy", "Lý do khác"] : ["Xe gặp sự cố", "Trùng lịch cho thuê", "Khách đề nghị hủy", "Lý do khác"];
    const data = await UI.form(
        "Hủy chuyến",
        [
            { name: "reason", label: "Lý do", type: "select", required: true, value: reasons[0], options: reasons.map((reason) => [reason, reason]) },
            { name: "detail", label: "Nói rõ hơn", type: "textarea" },
        ],
        { danger: true, okText: Number(preview.refund) && byCustomer ? `Hủy và nhận lại ${Market.money(preview.refund)}` : "Hủy chuyến", cancelText: "Giữ chuyến", message: cancelMessage(preview, byCustomer) },
    );
    if (!data) return false;
    const result = await Market.post(`/rental-bookings/${bookingId}/cancellation`, { reason: data.detail ? `${data.reason}: ${data.detail}` : data.reason });
    if (result.status === "Approved" && Number(result.refund) && preview.needsRefundAccount)
        await askRefundAccount(bookingId, `Chuyến đã hủy. Cho sàn biết nơi nhận ${Market.money(result.refund)} tiền hoàn.`);
    UI.toast(result.status === "Approved" ? "Đã hủy chuyến" : "Đã gửi yêu cầu hủy, nhân viên đang đối soát khoản chuyển");
    return true;
}
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(
    ["refund-account", "no-show", "cancel", "approve-cancel", "reject-cancel"],
    async (action, id, context) => {
        let note, reference;
        switch (action) {
            case "refund-account":
                if (!(await askRefundAccount(context.bookingId))) return false;
                break;
            case "no-show":
                note = await UI.prompt("Thông tin đã liên hệ và bằng chứng khách chưa đến nhận", { title: "Báo khách không đến nhận xe", multiline: true, danger: true, okText: "Gửi báo cáo" });
                if (!note) return false;
                await Market.post(`/rental-bookings/${context.bookingId}/no-show`, { reason: note });
                break;
            case "cancel":
                return cancelTrip(context);
            case "approve-cancel":
            case "reject-cancel":
                note = await UI.prompt(action === "approve-cancel" ? "Ghi chú" : "Lý do từ chối", { title: action === "approve-cancel" ? "Duyệt yêu cầu hủy" : "Từ chối yêu cầu hủy", multiline: true, required: action === "reject-cancel", danger: action === "reject-cancel" });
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
