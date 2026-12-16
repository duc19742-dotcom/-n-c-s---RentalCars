using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    public class Contract
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public string ContractNumber { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public string DocumentSnapshot { get; set; } = "";
        public string Terms { get; set; } = string.Empty;
        public string Status { get; set; } = "Hoạt động";

        [JsonIgnore]
        public Booking Booking { get; set; } = null!;
    }
}
