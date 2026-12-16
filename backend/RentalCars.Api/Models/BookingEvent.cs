using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    // Lưu lịch sử bất biến: ai thực hiện thao tác gì, lúc nào, trên booking nào.
    public class BookingEvent
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public int? ActorUserId
        {
            get; set;
        }
        public string Action { get; set; } = "";
        public string Description { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        [JsonIgnore] public Booking Booking { get; set; } = null!;
    }
}
