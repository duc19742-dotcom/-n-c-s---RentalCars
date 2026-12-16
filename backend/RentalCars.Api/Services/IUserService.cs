using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IUserService
    {
        Task<UserProfileDto?> GetMyProfileAsync(int userId);
        Task<(bool Success, string Message)> UpdateMyProfileAsync(int userId, UpdateProfileDto updateProfileDto);
    }
}
