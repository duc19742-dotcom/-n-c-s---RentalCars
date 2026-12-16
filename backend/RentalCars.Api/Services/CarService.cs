using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class CarService : ICarService
    {
        private readonly ICarRepository _carRepository;
        public CarService(ICarRepository carRepository)
        {
            _carRepository = carRepository;
        }
        public async Task<List<Car>> GetAllCarsAsync()
        {
            return await _carRepository.GetAllAsync();
        }

        public async Task<Car?> GetCarByIdAsync(int id)
        {
            return await _carRepository.GetByIdAsync(id);
        }

        public async Task<Car> AddCarAsync(Car car)
        {
            return await _carRepository.AddAsync(car);
        }

        public async Task<Car?> UpdateCarAsync(int id, Car updatedCar)
        {
            return await _carRepository.UpdateAsync(id, updatedCar);
        }

        public async Task<bool> DeleteCarAsync(int id)
        {
            return await _carRepository.DeleteAsync(id);
        }
    }
}
