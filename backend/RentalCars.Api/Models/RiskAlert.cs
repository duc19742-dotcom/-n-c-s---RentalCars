namespace RentalCars.Api.Models
{
    // Cảnh báo rủi ro chờ nhân viên kiểm tra. Hệ thống chỉ gợi ý, quyết định thuộc về nhân viên.
    public class RiskAlert
    {
        public int Id
        {
            get; set;
        }
        // CancelPattern, RapidBooking, OverlappingBookings, AmountOutlier, OverpaymentPattern,
        // DuplicateDocument, DuplicateLicenseNumber, SharedBankAccount
        public string Rule { get; set; } = "";
        public string Severity { get; set; } = "Medium"; // Low, Medium, High
        public int UserId
        {
            get; set;
        }
        public int? BookingId
        {
            get; set;
        }
        public string RelatedUserIds { get; set; } = "";
        public string RelatedBookingIds { get; set; } = "";
        public string Title { get; set; } = "";
        public string Details { get; set; } = "";
        // Dữ liệu đối chiếu cho màn hình nhân viên (ví dụ đường dẫn ảnh giấy tờ trùng).
        public string EvidenceJson { get; set; } = "{}";
        // Khóa chống tạo trùng: cùng luật + cùng bằng chứng chỉ tạo một cảnh báo.
        public string DedupeKey { get; set; } = "";
        public string Status { get; set; } = "Open"; // Open, InReview, Confirmed, Dismissed
        public int? ReviewerUserId
        {
            get; set;
        }
        public string ReviewNote { get; set; } = "";
        public DateTime? ReviewedAt
        {
            get; set;
        }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime LastDetectedAt { get; set; } = DateTime.UtcNow;
    }
}
