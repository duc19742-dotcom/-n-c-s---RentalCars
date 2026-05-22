namespace RentalCars.Api.Models
{
    public class HandoverReport
    {
        public int Id { get; set; }
        public int BookingId { get; set; }
        public string FuelLevel { get; set; } = string.Empty;
        public string CarCondition { get; set; } = string.Empty;
        public string Note { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public Booking? Booking { get; set; }
    }
}