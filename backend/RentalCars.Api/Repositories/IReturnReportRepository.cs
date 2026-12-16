using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IReturnReportRepository
    {
        Task<ReturnReport> AddAsync(ReturnReport report);
        Task<List<ReturnReport>> GetAllAsync();
        Task<ReturnReport?> GetByIdAsync(int id);
        Task<ReturnReport?> GetByBookingIdAsync(int bookingId);
    }
}
