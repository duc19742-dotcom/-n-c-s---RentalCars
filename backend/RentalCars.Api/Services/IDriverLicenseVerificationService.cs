using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IDriverLicenseVerificationService
    {
        Task ReopenAsync(int userId);
        Task<(bool Success, string Message, DriverLicenseVerificationDto? Verification)> SubmitAsync(int userId, SubmitDriverLicenseDto dto);
        Task<DriverLicenseVerificationDto?> GetMyVerificationAsync(int userId);
        Task<List<DriverLicenseVerificationDto>> GetPendingAsync();
        Task<(bool Success, string Message)> ApproveAsync(int id, int reviewerUserId, int approvedMaxSeats);
        Task<(bool Success, string Message)> RejectAsync(int id, int reviewerUserId, string reason);
    }
}
