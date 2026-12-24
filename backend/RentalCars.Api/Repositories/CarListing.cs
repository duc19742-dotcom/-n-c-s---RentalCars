using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    // Xe kèm số liệu công khai: điểm đánh giá trung bình và số chuyến đã hoàn tất.
    public class CarListing
    {
        public Car Car { get; set; } = null!;
        public double? Rating
        {
            get; set;
        }
        public int ReviewCount
        {
            get; set;
        }
        public int TripCount
        {
            get; set;
        }
    }
    public sealed record BusyRange(DateTime Start, DateTime End);
    public sealed record CityFacet(string City, int Count, decimal MinPrice);
    public sealed record BrandFacet(string Brand, int Count);
}
