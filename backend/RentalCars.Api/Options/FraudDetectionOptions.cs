namespace RentalCars.Api.Options
{
    // Ngưỡng phát hiện giao dịch bất thường. Đây là luật cảnh báo cho nhân viên kiểm tra,
    // không tự khóa tài khoản hay hủy đơn. Điều chỉnh theo dữ liệu vận hành thực tế.
    public class FraudDetectionOptions
    {
        public bool Enabled { get; set; } = true;
        public int ScanIntervalMinutes { get; set; } = 10;
        public int LookbackDays { get; set; } = 30;

        // Đặt rồi hủy / bỏ giữ chỗ nhiều lần.
        public int MinCancellations { get; set; } = 3;
        public double MinCancelRatio { get; set; } = 0.5;

        // Đặt dồn dập trong thời gian ngắn.
        public int RapidBookingCount { get; set; } = 3;
        public int RapidWindowMinutes { get; set; } = 60;

        // Giá trị đơn lệch mẫu so với lịch sử của chính khách.
        public int MinHistoryForOutlier { get; set; } = 2;
        public decimal OutlierMultiplier { get; set; } = 3;
        public decimal NewCustomerHighValue { get; set; } = 20_000_000;

        // Chuyển thừa rồi đòi hoàn nhiều lần.
        public int OverpaymentCount { get; set; } = 2;

        // Ảnh giấy tờ gần giống nhau: số bit khác nhau tối đa trên 256 bit dHash.
        public int NearDuplicateMaxDistance { get; set; } = 16;
        public int BackfillBatchSize { get; set; } = 50;
    }
}
