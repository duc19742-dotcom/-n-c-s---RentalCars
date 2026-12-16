namespace RentalCars.Api.Models
{
    // Một lần chia sẻ vị trí từ một điện thoại cho một chuyến. Chỉ tồn tại trong thời gian chuyến đang chạy.
    public class TrackingSession
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public int CarId
        {
            get; set;
        }
        public int DeviceUserId
        {
            get; set;
        }
        public string DeviceLabel { get; set; } = "";
        public string Status { get; set; } = "Active"; // Active, Stopped
        public string StopReason { get; set; } = "";
        public DateTime ConsentAt { get; set; } = DateTime.UtcNow;
        public DateTime StartedAt { get; set; } = DateTime.UtcNow;
        public DateTime? EndedAt
        {
            get; set;
        }
        // Lần cuối server nhận dữ liệu; dùng để phát hiện mất kết nối.
        public DateTime? LastSeenAt
        {
            get; set;
        }
        // Điểm hợp lệ gần nhất (đã lọc nhiễu), dùng cộng dồn quãng đường và kiểm tra vùng.
        public DateTime? LastPointAt
        {
            get; set;
        }
        public double? LastLatitude
        {
            get; set;
        }
        public double? LastLongitude
        {
            get; set;
        }
        public double? LastAccuracyMeters
        {
            get; set;
        }
        public double? LastSpeedKmh
        {
            get; set;
        }
        public double DistanceMeters
        {
            get; set;
        }
        public int PointCount
        {
            get; set;
        }
        public bool IsOutOfZone
        {
            get; set;
        }
        public bool IsConnectionLost
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Timestamp, System.Text.Json.Serialization.JsonIgnore]
        public byte[] RowVersion { get; set; } = [];
    }
}
