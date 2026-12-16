using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    public class BookingChangeRequest
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public DateTime NewEndDate
        {
            get; set;
        }
        public decimal AdditionalPrice
        {
            get; set;
        }
        public decimal AdditionalCommission
        {
            get; set;
        }
        public string Reason { get; set; } = "";
        public string Status { get; set; } = "Pending";
        public string ReviewNote { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        [JsonIgnore] public Booking Booking { get; set; } = null!;
    }
}
