namespace RentalCars.Api.Models
{
    public class UserNotification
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
        public string Message { get; set; } = "";
        // Trang cần mở khi bấm vào thông báo; để trống thì mở chuyến theo BookingId.
        public string Link { get; set; } = "";
        public bool IsRead
        {
            get; set;
        }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
