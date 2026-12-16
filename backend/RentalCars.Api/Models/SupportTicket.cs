namespace RentalCars.Api.Models
{
    public class SupportTicket
    {
        public int Id
        {
            get; set;
        }
        public int UserId
        {
            get; set;
        }
        public int? BookingId
        {
            get; set;
        }
        public string Subject { get; set; } = "";
        public string Message { get; set; } = "";
        public string Category { get; set; } = "Support";
        public string Status { get; set; } = "Open";
        public string StaffReply { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? RepliedAt
        {
            get; set;
        }
    }
}
