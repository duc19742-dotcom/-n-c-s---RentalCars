// Chủ xe nhận/từ chối đơn; khách chỉ thanh toán sau khi được chấp nhận.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(["accept", "decline"], async (action, id, context) => {
    let note, reference;
    switch (action) {
        case "accept":
        case "decline":
            note = await UI.prompt(action === "accept" ? "Lời nhắn cho khách" : "Lý do từ chối", { title: action === "accept" ? "Nhận đơn thuê" : "Từ chối đơn thuê", multiline: true, required: action === "decline", danger: action === "decline", okText: action === "accept" ? "Nhận đơn" : "Từ chối" });
            if (note === null) return false;
            await Market.post(`/rental-bookings/${context.bookingId}/host-decision`, {
                approve: action === "accept",
                note,
            });
            break;
    }
    return true;
});
