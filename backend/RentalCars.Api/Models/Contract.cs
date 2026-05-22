namespace RentalCars.Api.Models
{
    public class Contract
    {
        public int Id { get; set; }
        public int BookingId { get; set; }
        public string ContractNumber { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public string Terms { get; set; } = string.Empty;
        public string Status { get; set; } = "Hoạt động";

        public Booking Booking { get; set; } = null!;
    }
}