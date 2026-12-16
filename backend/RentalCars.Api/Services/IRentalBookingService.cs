using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IRentalBookingService
    {
        Task<object> DetailsAsync(int id, int userId, bool isStaff);
        Task<object> ListAsync(int userId, bool asHost, bool isAdmin);
        Task DecideAsync(int id, int hostId, bool isAdmin, ReviewHostDto dto);
        Task ExpireAsync();
        Task<object> NotificationsAsync(int userId);
        Task ReadNotificationAsync(int userId, int id);
        Task ReadAllNotificationsAsync(int userId);
        Task<object?> LastRefundAccountAsync(int userId);
    }
}
