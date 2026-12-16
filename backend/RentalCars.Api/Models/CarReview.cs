namespace RentalCars.Api.Models
{
    public class CarReview
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public int CarId
        {
            get; set;
        }
        public int UserId
        {
            get; set;
        }
        public int Rating
        {
            get; set;
        }
        public string Comment { get; set; } = "";
        public bool IsVisible { get; set; } = true;
        public string ModerationReason { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
