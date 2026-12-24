// Các quyết định gia hạn/trả sớm chỉ có hiệu lực sau khi các bên chấp nhận.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(
    ["early-refund", "accept-early-refund", "reject-early-refund", "approve-extension", "reject-extension"],
    async (action, id, context) => {
        let note, reference;
        switch (action) {
            case "early-refund": {
                const data = await UI.form("Đề nghị hoàn tiền khi trả sớm", [
                    { name: "amount", label: "Số tiền thuê đề nghị hoàn (₫)", type: "number", required: true, min: 1 },
                    { name: "reason", label: "Lý do và thỏa thuận", type: "textarea", required: true },
                ], { okText: "Gửi đề nghị" });
                if (!data) return false;
                const { amount, reason } = data;
                await Market.post(`/early-return-refunds/${context.bookingId}`, { amount, reason });
                break;
            }
            case "accept-early-refund":
            case "reject-early-refund":
                await Market.post(`/early-return-refunds/${context.bookingId}/decision`, {
                    approve: action === "accept-early-refund",
                });
                break;
            case "approve-extension":
            case "reject-extension":
                note = await UI.prompt(action === "approve-extension" ? "Lời nhắn cho khách" : "Lý do từ chối", { title: action === "approve-extension" ? "Đồng ý gia hạn" : "Từ chối gia hạn", multiline: true, required: action === "reject-extension", danger: action === "reject-extension", okText: action === "approve-extension" ? "Đồng ý" : "Từ chối" });
                if (note === null) return false;
                await Market.post(`/booking-changes/${context.bookingId}/review`, {
                    approve: action === "approve-extension",
                    note,
                });
                break;
        }
        return true;
    },
);
