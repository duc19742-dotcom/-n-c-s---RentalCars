using RentalCars.Api.Dtos;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class UserService : IUserService
    {
        private readonly IUserRepository _userRepository;

        public UserService(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        public async Task<UserProfileDto?> GetMyProfileAsync(int userId)
        {
            var user = await _userRepository.GetByIdAsync(userId);

            if (user == null)
            {
                return null;
            }

            return new UserProfileDto
            {
                Id = user.Id,
                FullName = user.FullName,
                Email = user.Email,
                PhoneNumber = user.PhoneNumber,
                DateOfBirth = user.DateOfBirth,
                Gender = user.Gender,
                AvatarUrl = user.AvatarUrl,
                Address = user.Address,
                Role = user.Role
            };
        }

        public async Task<(bool Success, string Message)> UpdateMyProfileAsync(int userId, UpdateProfileDto updateProfileDto)
        {
            var user = await _userRepository.GetByIdAsync(userId);

            if (user == null)
            {
                return (false, "Không tìm thấy người dùng");
            }

            user.FullName = updateProfileDto.FullName;
            user.PhoneNumber = updateProfileDto.PhoneNumber;
            user.DateOfBirth = updateProfileDto.DateOfBirth;
            user.Gender = updateProfileDto.Gender;
            user.AvatarUrl = updateProfileDto.AvatarUrl;
            user.Address = updateProfileDto.Address;

            await _userRepository.UpdateAsync(user);

            return (true, "Cập nhật hồ sơ thành công");
        }

    }
}
