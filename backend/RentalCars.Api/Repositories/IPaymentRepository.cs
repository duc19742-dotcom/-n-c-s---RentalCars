using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IPaymentRepository
    {
        Task<Payment> AddAsync(Payment payment);
        Task<Payment?> GetByIdAsync(int id);
        Task<Payment?> GetByBookingIdAsync(int bookingId);
        Task<List<Payment>> GetAllAsync();
        Task UpdateAsync(Payment payment);
    }
}
