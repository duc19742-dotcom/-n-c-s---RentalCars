using RentalCars.Api.Dtos;
using RentalCars.Api.Repositories;
namespace RentalCars.Api.Services
{
    public class RevenueReportService : IRevenueReportService
    {
        private readonly IRevenueReportRepository _repository;
        public RevenueReportService(IRevenueReportRepository repository)
        {
            _repository = repository;
        }
        public Task<RevenueReportDto> ReportAsync(int userId, bool isAdmin) => _repository.ReportAsync(isAdmin ? null : userId);
    }
}
