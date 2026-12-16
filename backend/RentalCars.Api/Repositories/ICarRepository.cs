using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface ICarRepository
    {
        Task<List<Car>> GetAllAsync();
        Task<Car?> GetByIdAsync(int id);
        Task<Car> AddAsync(Car car);
        Task<Car?> UpdateAsync(int id, Car updatedCar);
        Task<bool> DeleteAsync(int id);
    }
}
