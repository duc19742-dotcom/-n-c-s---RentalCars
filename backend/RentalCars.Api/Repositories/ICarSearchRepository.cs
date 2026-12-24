using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface ICarSearchRepository
    {
        Task<(List<CarListing> Cars, int Total)> SearchAsync(CarSearchDto query);
        Task<CarListing?> ListingAsync(int carId);
        Task<List<CarListing>> ListingsAsync(IReadOnlyCollection<int> carIds);
        Task<List<CarListing>> SimilarAsync(Car car, int take);
        Task<List<BusyRange>> BusyRangesAsync(int carId, DateTime from, DateTime to);
        Task<List<CityFacet>> CitiesAsync();
        Task<List<BrandFacet>> BrandsAsync();
        Task<bool> IsAvailableAsync(int carId, DateTime start, DateTime end, int? exceptBookingId = null);
    }
}
