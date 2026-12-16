using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IHostCalendarService
    {
        Task<object> ListAsync(int carId, int userId, bool isAdmin);
        Task AddAsync(int carId, int userId, bool isAdmin, CalendarBlockDto dto);
        Task RemoveAsync(int id, int userId, bool isAdmin);
    }
}
