// Khách báo chuyển tiền và nhân viên đối soát khoản thu/hoàn; không gọi ngân hàng.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(
    ["transferred", "confirm-payment", "reject-payment", "refund"],
    async (action, id, context) => {
        let note, reference;
        switch (action) {
            case "transferred":
                await Market.post(`/rental-bookings/${context.bookingId}/transactions/${id}/transferred`);
                break;
            case "confirm-payment":
            case "reject-payment":
                const approve = action === "confirm-payment";
                const expected = context.booking.transactions.find((t) => t.id === id)?.amount;
                const data = await UI.form(
                    approve ? "Xác nhận đã nhận tiền" : "Từ chối khoản chuyển",
                    approve
                        ? [
                              { name: "reference", label: "Mã giao dịch ngân hàng đã kiểm tra", required: true },
                              { name: "actualAmount", label: "Số tiền thực tế nhận được (₫)", type: "number", required: true, min: 0, value: expected ?? "" },
                              { name: "note", label: "Ghi chú đối soát", type: "textarea" },
                          ]
                        : [{ name: "note", label: "Lý do từ chối", type: "textarea", required: true }],
                    { okText: approve ? "Xác nhận" : "Từ chối", danger: !approve },
                );
                if (!data) return false;
                reference = approve ? data.reference : "";
                const actualAmount = approve ? data.actualAmount : null;
                note = data.note || "";
                await Market.post(`/rental-bookings/${context.bookingId}/transactions/${id}/review`, {
                    approve: action === "confirm-payment",
                    bankReference: reference,
                    actualAmount,
                    note,
                });
                break;
            case "refund":
                reference = await UI.prompt("Mã giao dịch hoàn tiền thực tế", { title: "Ghi nhận đã hoàn tiền", okText: "Ghi nhận" });
                if (!reference) return false;
                await Market.post(`/rental-bookings/${context.bookingId}/transactions/${id}/refund`, {
                    approve: true,
                    bankReference: reference,
                });
                break;
        }
        return true;
    },
);
