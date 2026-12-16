namespace RentalCars.Api.Models
{
    // Ghi email trong cùng transaction nghiệp vụ; worker gửi lại khi SMTP tạm thời lỗi.
    public class EmailOutbox
    {
        public int Id
        {
            get; set;
        }
        public int? BookingId
        {
            get; set;
        }
        public string Kind { get; set; } = "Notice";
        public string Recipient { get; set; } = "";
        public string Subject { get; set; } = "";
        public string Body { get; set; } = "";
        public string Status { get; set; } = "Pending";
        public int Attempts
        {
            get; set;
        }
        public DateTime NextAttemptAt { get; set; } = DateTime.UtcNow;
        public DateTime? LeaseExpiresAt
        {
            get; set;
        }
        public DateTime? SentAt
        {
            get; set;
        }
    }
}
