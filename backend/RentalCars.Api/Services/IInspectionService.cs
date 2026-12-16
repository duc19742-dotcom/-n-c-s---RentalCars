using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IInspectionService
    {
        Task SubmitAsync(int bookingId, int userId, bool isStaff, bool isReturn, InspectionDto dto);
        Task ConfirmAsync(int bookingId, int userId, bool isReturn, List<string>? photoUrls = null);
        Task AutoConfirmAsync();
        Task ReleaseSecurityAsync(int bookingId, int staffId);
    }
}
