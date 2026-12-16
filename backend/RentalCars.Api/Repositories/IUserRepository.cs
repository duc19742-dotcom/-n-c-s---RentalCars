using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public interface IUserRepository
    {
        Task<User?> GetByEmailAsync(string email);
        Task<User> AddAsync(User user);
        Task<User?> GetByIdAsync(int id); //lấy user theo id từ token
        Task UpdateAsync(User user); // cập nhập password mới
        Task<List<User>> GetAllAsync();
        Task DeleteAsync(User user);
        Task<List<User>> GetByRoleAsync(string role);
    }
}
