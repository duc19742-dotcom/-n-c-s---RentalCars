using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    public class Payment
    {
        public int Id
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Timestamp]
        [System.Text.Json.Serialization.JsonIgnore]
        public byte[] RowVersion { get; set; } = [];
        public int BookingId
        {
            get; set;
        }
        public decimal Amount
        {
            get; set;
        }
        public string PaymentMethod { get; set; } = "Chuyển khoản";
        public string Status { get; set; } = "Chờ chuyển khoản";
        public string TransactionCode { get; set; } = string.Empty;
        public string TransferContent { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? TransferredAt
        {
            get; set;
        }
        public DateTime? ConfirmedAt
        {
            get; set;
        }
        public string Note { get; set; } = string.Empty;

        [JsonIgnore]
        public Booking Booking { get; set; } = null!;
    }
}
