using RentalCars.Api.Dtos;
using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public interface IAuthService
    {
        Task<(bool Success, string Message, User? User)> RegisterAsync(RegisterDto registerDto);
        Task<(bool Success, string Message, User? User, string? Token)> LoginAsync(LoginDto loginDto);
        Task<string?> RefreshAsync(int userId);
        Task<(bool Success, string Message)> ChangePasswordAsync(int userId, ChangePasswordDto changePasswordDto); //nhận userId, nhận DTO đổi pass -> trả về kết quả
        Task<(bool Success, string Message)> SendForgotPasswordOtpAsync(SendForgotPasswordOtpDto dto);
        Task<(bool Success, string Message)> ResetPasswordWithOtpAsync(ResetPasswordWithOtpDto dto);

    }
}
