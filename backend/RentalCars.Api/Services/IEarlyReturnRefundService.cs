using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IEarlyReturnRefundService
    {
        Task ProposeAsync(int bookingId, int hostId, EarlyReturnRefundDto dto);
        Task DecideAsync(int bookingId, int userId, bool accept);
    }
}
