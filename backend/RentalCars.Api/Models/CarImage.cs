namespace RentalCars.Api.Models
{
    public class CarImage
    {
        public int Id
        {
            get; set;
        }
        public int CarId
        {
            get; set;
        }
        public string ImageUrl { get; set; } = string.Empty;
        public bool IsCover
        {
            get; set;
        }
        public int SortOrder
        {
            get; set;
        }
    }
}
