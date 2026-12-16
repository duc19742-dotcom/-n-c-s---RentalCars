// Khách xác nhận biên bản; nhân viên chỉ tạo khoản hoàn bảo đảm khi đủ điều kiện.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(
    ["confirm-handover", "confirm-return", "release-security"],
    async (action, id, context) => {
        let note, reference;
        switch (action) {
            case "confirm-handover":
            case "confirm-return":
                if (!(await UI.confirm("Bạn đã kiểm tra ảnh, số km, nhiên liệu và phụ phí trong biên bản?", { title: "Xác nhận biên bản", okText: "Đã kiểm tra" }))) return false;
                await Market.post(
                    `/rental-inspections/${context.bookingId}/${action === "confirm-return" ? "return" : "handover"}/confirm`,
                );
                break;
            case "release-security":
                await Market.post(`/rental-inspections/${context.bookingId}/release-security`);
                break;
        }
        return true;
    },
);
