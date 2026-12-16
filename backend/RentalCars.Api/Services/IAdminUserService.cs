using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IAdminUserService
    {
        Task<List<AdminUserDto>> GetAllUsersAsync();
    }
}
