// Đánh giá chỉ được backend nhận từ khách có chuyến hoàn tất.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(["review-car"], async (action, id, context) => {
    switch (action) {
        case "review-car": {
            const data = await UI.form("Đánh giá chuyến đi", [
                { name: "rating", label: "Bạn chấm chuyến này mấy sao?", type: "stars", required: true, value: "5", options: [["1", "1 sao, tệ"], ["2", "2 sao, chưa tốt"], ["3", "3 sao, bình thường"], ["4", "4 sao, tốt"], ["5", "5 sao, rất tốt"]] },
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
