using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IHandoverReportService
    {
        Task<(bool Success, string Message, HandoverReportDto? Report)> CreateAsync(CreateHandoverReportDto dto);
        Task<List<HandoverReportDto>> GetAllAsync();
        Task<HandoverReportDto?> GetByIdAsync(int id);
    }
}
