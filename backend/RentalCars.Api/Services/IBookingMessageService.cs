namespace RentalCars.Api.Services
{
    public interface IBookingMessageService
    {
        Task<object> ListAsync(int bookingId, int userId, bool isStaff, int afterId);
        Task<object> SendAsync(int bookingId, int userId, bool isStaff, string body);
    }
}
