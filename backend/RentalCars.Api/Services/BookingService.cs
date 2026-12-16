using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class BookingService : IBookingService
    {
        private readonly IBookingRepository _bookingRepository;
        public BookingService(IBookingRepository bookingRepository)
        {
            _bookingRepository = bookingRepository;
        }

        public async Task<Booking> AddBookingAsync(Booking booking)
        {
            return await _bookingRepository.AddAsync(booking);
        }

        public async Task<List<Booking>> GetBookingsByUserIdAsync(int userId)
        {
            return await _bookingRepository.GetByUserIdAsync(userId);
        }

        public async Task<List<Booking>> GetAllBookingsAsync()
        {
            return await _bookingRepository.GetAllAsync();
        }

        public async Task<Booking?> UpdateStatusAsync(int id, string status)
        {
            return await _bookingRepository.UpdateStatusAsync(id, status);
        }

        public async Task<Booking?> CancelByUserAsync(int bookingId, int UserId)
        {
            return await _bookingRepository.CancelByUserAsync(bookingId, UserId);
        }

        public async Task<bool> HasOverlappingBookingAsync(int carId, DateTime startDate, DateTime endDate)
        {
            return await _bookingRepository.HasOverlappingBookingAsync(carId, startDate, endDate);
        }

        public async Task<bool> DeleteCancelledBookingAsync(int id)
        {
            return await _bookingRepository.DeleteCancelledAsync(id);
        }
    }
}
