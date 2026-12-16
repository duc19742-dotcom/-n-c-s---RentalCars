using RentalCars.Api.Dtos;
namespace RentalCars.Api.Repositories
{
    public interface IRevenueReportRepository
    {
        Task<RevenueReportDto> ReportAsync(int? hostId);
    }
}
