using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface ICarSearchRepository
    {
        Task<(List<Car> Cars, int Total)> SearchAsync(CarSearchDto query);
        Task<bool> IsAvailableAsync(int carId, DateTime start, DateTime end, int? exceptBookingId = null);
    }
}
