using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IReviewRepository
    {
        Task<List<ReviewListing>> ListAsync(int carId);
        Task<Dictionary<int, int>> BreakdownAsync(int carId);
        Task<List<ReviewListing>> HighlightsAsync(int count);
        Task AddAsync(CarReview review);
        Task HideAsync(int id, string reason);
    }
}
