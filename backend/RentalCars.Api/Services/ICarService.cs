using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public interface ICarService
    {
        Task<List<Car>> GetAllCarsAsync();
        Task<Car?> GetCarByIdAsync(int id);
        Task<Car> AddCarAsync(Car car);
        Task<Car?> UpdateCarAsync(int id, Car updatedCar);
        Task<bool> DeleteCarAsync(int id);
    }
}
