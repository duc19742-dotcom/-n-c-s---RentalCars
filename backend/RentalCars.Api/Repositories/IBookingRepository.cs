using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IBookingRepository
    {
        Task<Booking> AddAsync(Booking booking);
        Task<List<Booking>> GetByUserIdAsync(int userId);
        Task<List<Booking>> GetAllAsync(); //Lấy toàn bộ booking cho Admin
        Task<Booking?> UpdateStatusAsync(int id, string status); //Update Booking
        Task<Booking?> CancelByUserAsync(int bookingId, int userId); //booking cần hủy, người đang login
        Task<bool> HasOverlappingBookingAsync(int carId, DateTime startDate, DateTime endDate);
        Task<Booking?> GetByIdAsync(int id);
        Task<bool> DeleteCancelledAsync(int id);
        
    }
}