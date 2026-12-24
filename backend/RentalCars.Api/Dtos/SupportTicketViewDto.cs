namespace RentalCars.Api.Dtos
{
    // Yêu cầu hỗ trợ kèm tên và số điện thoại người gửi, để nhân viên biết đang trả lời ai.
    public class SupportTicketViewDto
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
        public string Category { get; set; } = "";
        public string Status { get; set; } = "";
        public string StaffReply { get; set; } = "";
        public DateTime CreatedAt
        {
            get; set;
        }
        public DateTime? RepliedAt
        {
            get; set;
        }
        public string SenderName { get; set; } = "";
        public string SenderPhone { get; set; } = "";
    }
}
