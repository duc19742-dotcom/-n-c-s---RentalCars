using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    // Một booking có nhiều giao dịch. Tiền thuê và tiền bảo đảm luôn được hạch toán riêng.
    public class BookingTransaction
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public string Kind { get; set; } = "Rental"; // Rental, SecurityDeposit, ExtraFee, RefundRental, RefundSecurity
        public decimal ExpectedAmount
        {
            get; set;
        }
        public int? ParentTransactionId
        {
            get; set;
        }
        public decimal Amount
        {
            get; set;
        }
        public string Status { get; set; } = "PendingTransfer";
        public string TransferContent { get; set; } = "";
        [JsonIgnore] public string RefundAccountSnapshot { get; set; } = "";
        public string BankReference { get; set; } = "";
        public string Note { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? ConfirmedAt
        {
            get; set;
        }
        public int? ConfirmedByUserId
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Timestamp, JsonIgnore]
        public byte[] RowVersion { get; set; } = [];
        [JsonIgnore] public Booking Booking { get; set; } = null!;
    }
}
