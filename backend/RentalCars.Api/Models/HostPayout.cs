namespace RentalCars.Api.Models
{
    // Một quyết toán/booking; chỉ admin xác nhận sau khi chuyển khoản thực tế cho chủ xe.
    public class HostPayout
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public int HostUserId
        {
            get; set;
        }
        public decimal GrossRental
        {
            get; set;
        }
        public decimal Commission
        {
            get; set;
        }
        public decimal Amount
        {
            get; set;
        }
        public string Status { get; set; } = "Pending";
        public string BankReference { get; set; } = "";
        public string BankAccountSnapshot { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime? PaidAt
        {
            get; set;
        }
        public int? PaidByUserId
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Timestamp] public byte[] RowVersion { get; set; } = [];
    }
}
