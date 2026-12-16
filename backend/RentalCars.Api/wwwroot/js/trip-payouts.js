// Quyết toán hoa hồng và nơi nhận tiền; chỉ Admin ghi nhận khoản đã chi thực tế.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(["payout", "payout-destination", "payout-paid"], async (action, id, context) => {
    let note, reference;
    switch (action) {
        case "payout":
            await Market.post(`/host-payouts/${context.bookingId}`);
            break;
        case "payout-destination":
            note = await UI.prompt("Căn cứ hoặc mã yêu cầu hỗ trợ đã xác minh", { title: "Đổi tài khoản nhận tiền của chủ xe", multiline: true });
            if (!note) return false;
            await Market.post(`/host-payouts/${context.bookingId}/destination`, { reason: note });
            break;
        case "payout-paid":
            reference = await UI.prompt("Mã chuyển khoản thực tế cho chủ xe", { title: "Ghi nhận đã chi cho chủ xe", okText: "Ghi nhận" });
            if (!reference) return false;
            await Market.post(`/host-payouts/${context.bookingId}/paid`, {
                approve: true,
                bankReference: reference,
            });
            break;
    }
    return true;
});
