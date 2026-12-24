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

        public Task<Booking> AddBookingAsync(Booking booking) => _bookingRepository.AddAsync(booking);
    }
}
