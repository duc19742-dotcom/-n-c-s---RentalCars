using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public class ReturnReportRepository : IReturnReportRepository
    {
        private readonly AppDbContext _context;

        public ReturnReportRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<ReturnReport> AddAsync(ReturnReport report)
        {
            var booking = await _context.Bookings.FindAsync(report.BookingId);
            if (booking == null)
                throw new RentalCars.Api.Services.BusinessRuleException("Không tìm thấy booking");
            booking.Status = "Completed";
            _context.ReturnReports.Add(report);
            await _context.SaveChangesAsync();
            return report;
        }

        public async Task<List<ReturnReport>> GetAllAsync()
        {
            return await _context.ReturnReports
                .Include(r => r.Booking)
                .ThenInclude(b => b.User)
                .Include(r => r.Booking)
                .ThenInclude(b => b.Car)
                .OrderByDescending(r => r.Id)
                .ToListAsync();
        }

        public async Task<ReturnReport?> GetByIdAsync(int id)
        {
            return await _context.ReturnReports
                .Include(r => r.Booking)
                .ThenInclude(b => b.User)
                .Include(r => r.Booking)
                .ThenInclude(b => b.Car)
                .FirstOrDefaultAsync(r => r.Id == id);
        }

        public async Task<ReturnReport?> GetByBookingIdAsync(int bookingId)
        {
            return await _context.ReturnReports
                .FirstOrDefaultAsync(r => r.BookingId == bookingId);
        }
    }
}
