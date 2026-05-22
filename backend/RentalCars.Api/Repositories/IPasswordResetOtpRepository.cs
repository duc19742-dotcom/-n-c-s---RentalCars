using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IPasswordResetOtpRepository
    {
        Task AddAsync(PasswordResetOtp otp);
        Task<PasswordResetOtp?> GetLatestValidOtpAsync(string email, string otpCode);
        Task MarkAsUsedAsync(PasswordResetOtp otp);
    }
}