using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IHostCalendarRepository
    {
        Task<List<CarAvailabilityBlock>> ListAsync(int carId);
        Task AddAsync(CarAvailabilityBlock block, int ownerId, bool isAdmin);
        Task RemoveAsync(int id, int ownerId, bool isAdmin);
    }
}
