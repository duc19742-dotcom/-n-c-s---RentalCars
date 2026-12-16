using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IReturnReportService
    {
        Task<(bool Success, string Message, ReturnReportDto? Report)> CreateAsync(CreateReturnReportDto dto);
        Task<List<ReturnReportDto>> GetAllAsync();
        Task<ReturnReportDto?> GetByIdAsync(int id);
    }
}
