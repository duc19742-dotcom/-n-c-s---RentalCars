using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IPasswordResetOtpRepository
    {
        Task<bool> AddAsync(PasswordResetOtp otp);
        Task<bool> ResetPasswordAsync(string email, string otpCode, string passwordHash);
    }
}
