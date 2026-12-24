using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    public class CancellationRequest
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public int RequestedByUserId
        {
            get; set;
        }
        public string Category { get; set; } = "Cancellation";
        public string Reason { get; set; } = "";
        public string Status { get; set; } = "Pending";
        public decimal Fee
        {
            get; set;
        }
        // Tỷ lệ phí áp dụng trên tiền giữ chỗ và hệ thống có tự xử lý hay chờ nhân viên.
        public decimal FeePercent
        {
            get; set;
        }
        public bool AutoApproved
        {
            get; set;
        }
        public decimal RefundAmount
        {
            get; set;
        }
        public string ReviewNote { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? ReviewedAt
        {
            get; set;
        }
        [JsonIgnore] public Booking Booking { get; set; } = null!;
    }
}
