using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    // Tin nhắn giữa khách và chủ xe trong một chuyến; nhân viên sàn chỉ tham gia khi hỗ trợ.
    public class BookingMessage
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public int SenderUserId
        {
            get; set;
        }
        public string Body { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        // Thời điểm bên kia mở cuộc trò chuyện. Null là chưa đọc.
        public DateTime? ReadAt
        {
            get; set;
        }
        [JsonIgnore] public Booking Booking { get; set; } = null!;
    }
}
