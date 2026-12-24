using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public class ReviewListing
    {
        public CarReview Review { get; set; } = null!;
        public string AuthorName { get; set; } = "";
        public string CarName { get; set; } = "";
        public string City { get; set; } = "";
    }
}
