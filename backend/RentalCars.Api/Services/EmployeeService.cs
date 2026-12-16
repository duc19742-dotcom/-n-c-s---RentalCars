using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class EmployeeService : IEmployeeService
    {
        private readonly IUserRepository _userRepository;

        public EmployeeService(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        public async Task<List<EmployeeDto>> GetAllEmployeesAsync()
        {
            var employees = await _userRepository.GetByRoleAsync("Employee");

            return employees.Select(e => new EmployeeDto
            {
                Id = e.Id,
                FullName = e.FullName,
                Email = e.Email,
                Role = e.Role,
                PhoneNumber = e.PhoneNumber,
                Gender = e.Gender,
                Address = e.Address
            }).ToList();
        }

        public async Task<(bool Success, string Message, EmployeeDto? Employee)> CreateEmployeeAsync(CreateEmployeeDto dto)
        {
            var existingUser = await _userRepository.GetByEmailAsync(dto.Email);

            if (existingUser != null)
            {
                return (false, "Email đã tồn tại", null);
            }

            var employee = new User
            {
                FullName = dto.FullName,
                Email = dto.Email.Trim().ToLowerInvariant(),
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password),
                Role = "Employee",
                PhoneNumber = dto.PhoneNumber,
                Gender = dto.Gender,
                Address = dto.Address
            };

            var created = await _userRepository.AddAsync(employee);

            return (true, "Tạo nhân viên thành công", new EmployeeDto
            {
                Id = created.Id,
                FullName = created.FullName,
                Email = created.Email,
                Role = created.Role,
                PhoneNumber = created.PhoneNumber,
                Gender = created.Gender,
                Address = created.Address
            });
        }

        public async Task<(bool Success, string Message)> DeleteEmployeeAsync(int id)
        {
            var employee = await _userRepository.GetByIdAsync(id);

            if (employee == null)
            {
                return (false, "Không tìm thấy nhân viên");
            }

            if (employee.Role != "Employee")
            {
                return (false, "Tài khoản này không phải nhân viên");
            }

            await _userRepository.DeleteAsync(employee);
            return (true, "Xóa nhân viên thành công");
        }
    }
}
