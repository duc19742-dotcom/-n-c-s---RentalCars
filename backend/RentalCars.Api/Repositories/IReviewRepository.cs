using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IReviewRepository
    {
        Task<List<CarReview>> ListAsync(int carId);
        Task AddAsync(CarReview review);
        Task HideAsync(int id, string reason);
    }
}
