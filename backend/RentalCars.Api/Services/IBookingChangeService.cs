using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IBookingChangeService
    {
        Task<object> QuoteAsync(int bookingId, int userId, DateTime newEnd);
        Task RequestAsync(int bookingId, int userId, BookingChangeDto dto);
        Task ReviewAsync(int bookingId, int hostId, bool isAdmin, ReviewHostDto dto);
    }
}
