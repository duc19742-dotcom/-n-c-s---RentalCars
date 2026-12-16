using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public interface IBookingService
    {
        Task<Booking> AddBookingAsync(Booking booking);
        Task<List<Booking>> GetBookingsByUserIdAsync(int userId);
        Task<List<Booking>> GetAllBookingsAsync();
        Task<Booking?> UpdateStatusAsync(int id, string status);
        Task<Booking?> CancelByUserAsync(int bookingId, int UserId);
        Task<bool> HasOverlappingBookingAsync(int carId, DateTime startDate, DateTime endDate);
        Task<bool> DeleteCancelledBookingAsync(int id);
    }
}
