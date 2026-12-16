using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IRevenueReportService
    {
        Task<RevenueReportDto> ReportAsync(int userId, bool isAdmin);
    }
}
