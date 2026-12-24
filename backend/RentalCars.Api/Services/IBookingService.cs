using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public interface IBookingService
    {
        Task<Booking> AddBookingAsync(Booking booking);
    }
}
