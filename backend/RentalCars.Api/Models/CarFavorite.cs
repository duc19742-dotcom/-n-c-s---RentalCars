namespace RentalCars.Api.Models
{
    // Xe khách bấm tim để xem lại sau; mỗi khách lưu một xe một lần.
    public class CarFavorite
    {
        public int Id
        {
            get; set;
        }
        public int UserId
        {
            get; set;
        }
        public int CarId
        {
            get; set;
        }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
