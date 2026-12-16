using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IHandoverReportRepository
    {
        Task<HandoverReport> AddAsync(HandoverReport report);
        Task<List<HandoverReport>> GetAllAsync();
        Task<HandoverReport?> GetByIdAsync(int id);
        Task<HandoverReport?> GetByBookingIdAsync(int bookingId);
    }
}
