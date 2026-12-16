using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IEmployeeService
    {
        Task<List<EmployeeDto>> GetAllEmployeesAsync();
        Task<(bool Success, string Message, EmployeeDto? Employee)> CreateEmployeeAsync(CreateEmployeeDto dto);
        Task<(bool Success, string Message)> DeleteEmployeeAsync(int id);
    }
}
