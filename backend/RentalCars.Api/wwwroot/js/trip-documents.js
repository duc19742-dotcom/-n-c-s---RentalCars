// Tải chứng từ bằng Authorization header, không đưa token vào URL.
// Đăng ký handler; context được trip.js truyền vào, không tự đọc trạng thái toàn cục.
TripFeatureActions.register(["contract"], async (action, id, context) => {
    let note, reference;
    switch (action) {
        case "contract": {
            const response = await fetch(`${API_BASE_URL}/booking-documents/${context.bookingId}/contract`, {
                headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
            });
            if (!response.ok) throw new Error("Không tải được hợp đồng");
            // Mở hộp thoại in ngay trên trang (chọn "Lưu dưới dạng PDF" để có file).
            printHtml(await response.text(), `Hợp đồng chuyến #${context.bookingId}`);
            return false;
        }
    }
    return true;
});
