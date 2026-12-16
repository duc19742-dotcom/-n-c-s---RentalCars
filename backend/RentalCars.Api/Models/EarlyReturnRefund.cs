using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    public class EarlyReturnRefund
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public decimal Amount
        {
            get; set;
        }
        public string Reason { get; set; } = "";
        public string Status { get; set; } = "PendingCustomer";
        public int ProposedByUserId
        {
            get; set;
        }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? AcceptedAt
        {
            get; set;
        }
        [JsonIgnore] public Booking Booking { get; set; } = null!;
    }
}
