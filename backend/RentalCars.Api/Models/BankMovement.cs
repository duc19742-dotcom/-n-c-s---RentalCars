namespace RentalCars.Api.Models
{
    // Mã ngân hàng duy nhất trên cả sổ thu, hoàn tiền và chi chủ xe; chống dùng một biên lai nhiều lần.
    public class BankMovement
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public string Reference { get; set; } = "";
        public string Direction { get; set; } = "In";
        public decimal Amount
        {
            get; set;
        }
        public int RecordedByUserId
        {
            get; set;
        }
        public DateTime RecordedAt { get; set; } = DateTime.UtcNow;
    }
}
