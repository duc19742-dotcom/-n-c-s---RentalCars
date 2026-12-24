namespace RentalCars.Api.Dtos
{
    // Một khoản chi cho chủ xe, kèm nơi nhận đã chốt lúc lập quyết toán.
    public class HostPayoutDto
    {
        public int Id { get; set; }
        public int BookingId { get; set; }
        public int HostUserId { get; set; }
        public string HostName { get; set; } = "";
        public string CarName { get; set; } = "";
        public decimal GrossRental { get; set; }
        public decimal Commission { get; set; }
        // Phần chủ xe đã thu tay của khách, đã trừ khỏi số tiền sàn chuyển.
        public decimal CashCollected { get; set; }
        public decimal Amount { get; set; }
        public string Status { get; set; } = "";
        public string BankReference { get; set; } = "";
        public string BankName { get; set; } = "";
        public string BankAccount { get; set; } = "";
        public string BankAccountHolder { get; set; } = "";
        public DateTime CreatedAt { get; set; }
        public DateTime? PaidAt { get; set; }
    }
}
