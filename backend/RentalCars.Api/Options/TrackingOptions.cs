namespace RentalCars.Api.Options
{
    // Cấu hình theo dõi GPS bằng điện thoại đặt trên xe.
    public class TrackingOptions
    {
        public bool Enabled { get; set; } = true;
        // Điện thoại gửi vị trí theo chu kỳ này; trình duyệt có thể gửi thưa hơn khi chạy nền.
        public int SendIntervalSeconds { get; set; } = 15;
        public int ConnectionLostMinutes { get; set; } = 5;
        // Điểm kém chính xác hơn mức này vẫn lưu nhưng không dùng để tính quãng đường/vùng.
        public double MaxAccuracyMeters { get; set; } = 100;
        // Bỏ dao động GPS khi xe đứng yên.
        public double MinSegmentMeters { get; set; } = 15;
        // Bước nhảy vượt tốc độ này coi là nhiễu GPS.
        public double MaxSpeedKmh { get; set; } = 220;
        public int MaxPointsPerRequest { get; set; } = 100;
        public int PointRetentionDays { get; set; } = 90;
        public double DefaultGeofenceRadiusKm { get; set; } = 50;
    }
}
