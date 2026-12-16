// Đánh giá chỉ được backend nhận từ khách có chuyến hoàn tất.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(["review-car"], async (action, id, context) => {
    let note, reference;
    switch (action) {
        case "review-car": {
            const data = await UI.form("Đánh giá chuyến đi", [
                { name: "rating", label: "Điểm đánh giá", type: "select", required: true, value: "5", options: [["5", "5 · Rất tốt"], ["4", "4 · Tốt"], ["3", "3 · Bình thường"], ["2", "2 · Chưa tốt"], ["1", "1 · Tệ"]] },
                { name: "comment", label: "Trải nghiệm của bạn", type: "textarea", required: true, placeholder: "Xe, chủ xe, giao nhận…" },
            ], { okText: "Gửi đánh giá" });
            if (!data) return false;
            const rating = Number(data.rating);
            const comment = data.comment;
            if (!rating || !comment) return false;
            await Market.post(`/car-reviews/booking/${context.bookingId}`, { rating, comment });
            break;
        }
    }
    return true;
});
