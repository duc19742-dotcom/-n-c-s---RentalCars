namespace RentalCars.Api.Models
{
    public class Booking
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public User User { get; set; } = null!;
        public int CarId { get; set; }
        public Car Car { get; set; } = null!;
        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }
        public decimal TotalPrice { get; set; }

        public string Status { get; set; } = "Pending";
        public Contract? Contract { get; set; }
        public HandoverReport? HandoverReport { get; set; }
        public ReturnReport? ReturnReport { get; set; }
        public Payment? Payment { get; set; }
        public string PickupMethod { get; set; } = "AtLocation";
        public string? DeliveryAddress { get; set; }
        public decimal DeliveryFee { get; set; }
    }
}