using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Dtos;
namespace RentalCars.Api.Repositories
{
    public class RevenueReportRepository : IRevenueReportRepository
    {
        private readonly AppDbContext _context;
        public RevenueReportRepository(AppDbContext context)
        {
            _context = context;
        }
        public async Task<RevenueReportDto> ReportAsync(int? hostId)
        {
            var payouts = _context.HostPayouts.AsNoTracking().Where(p => !hostId.HasValue || p.HostUserId == hostId);
            // Chỉ khoản đã chi mới ghi nhận thu nhập/hoa hồng, không lấy tổng đơn làm doanh thu đã thu.
            return new RevenueReportDto
            {
                PaidToHosts = await payouts.Where(p => p.Status == "Paid").SumAsync(p => (decimal?)p.Amount) ?? 0,
                RecognizedCommission = await payouts.Where(p => p.Status == "Paid").SumAsync(p => (decimal?)p.Commission) ?? 0,
                PendingPayouts = await payouts.CountAsync(p => p.Status == "Pending"),
                PendingAmount = await payouts.Where(p => p.Status == "Pending").SumAsync(p => (decimal?)p.Amount) ?? 0,
                CompletedTrips = await _context.Bookings.CountAsync(b => (!hostId.HasValue || b.HostUserId == hostId) && b.Status == "Completed"),
                Cars = await _context.Cars.Where(c => !hostId.HasValue || c.OwnerUserId == hostId).OrderBy(c => c.Id).Take(500)
                    .Select(c => new CarRevenueDto
                    {
                        CarId = c.Id,
                        CarName = c.Brand + " " + c.Model,
                        CompletedTrips = _context.Bookings.Count(b => b.CarId == c.Id && b.Status == "Completed"),
                        PaidToHost = _context.HostPayouts.Where(p => p.Status == "Paid" && _context.Bookings.Any(b => b.Id == p.BookingId && b.CarId == c.Id)).Sum(p => (decimal?)p.Amount) ?? 0,
                        Commission = _context.HostPayouts.Where(p => p.Status == "Paid" && _context.Bookings.Any(b => b.Id == p.BookingId && b.CarId == c.Id)).Sum(p => (decimal?)p.Commission) ?? 0
                    }).ToListAsync()
            };
        }
    }
}
