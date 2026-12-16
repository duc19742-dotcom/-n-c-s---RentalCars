namespace RentalCars.Api.Models
{
    // Chặn lịch bảo trì, vệ sinh hoặc đơn đặt trực tiếp ngoài website.
    public class CarAvailabilityBlock
    {
        public int Id
        {
            get; set;
        }
        public int CarId
        {
            get; set;
        }
        public DateTime StartDate
        {
            get; set;
        }
        public DateTime EndDate
        {
            get; set;
        }
        public string Reason { get; set; } = "";
        public int CreatedByUserId
        {
            get; set;
        }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
