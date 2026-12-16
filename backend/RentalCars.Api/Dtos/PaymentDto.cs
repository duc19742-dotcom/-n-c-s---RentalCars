namespace RentalCars.Api.Dtos
{
    public class PaymentDto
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
        public string PaymentMethod { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public string TransactionCode { get; set; } = string.Empty;
        public string TransferContent { get; set; } = string.Empty;
        public DateTime CreatedAt
        {
            get; set;
        }
        public DateTime? TransferredAt
        {
            get; set;
        }
        public DateTime? ConfirmedAt
        {
            get; set;
        }
        public string Note { get; set; } = string.Empty;

        public string CustomerName { get; set; } = string.Empty;
        public string CarName { get; set; } = string.Empty;

        public string BankName { get; set; } = string.Empty;
        public string AccountNumber { get; set; } = string.Empty;
        public string AccountHolder { get; set; } = string.Empty;
    }
}
