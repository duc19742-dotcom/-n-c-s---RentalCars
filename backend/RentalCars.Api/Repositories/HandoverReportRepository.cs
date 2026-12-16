using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public class HandoverReportRepository : IHandoverReportRepository
    {
        private readonly AppDbContext _context;

        public HandoverReportRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<HandoverReport> AddAsync(HandoverReport report)
        {
            var booking = await _context.Bookings.FindAsync(report.BookingId);
            if (booking == null)
                throw new RentalCars.Api.Services.BusinessRuleException("Không tìm thấy booking");
            booking.Status = "InProgress";
            _context.HandoverReports.Add(report);
            await _context.SaveChangesAsync();
            return report;
        }

        public async Task<List<HandoverReport>> GetAllAsync()
        {
            return await _context.HandoverReports
                .Include(r => r.Booking)
                .ThenInclude(b => b.User)
                .Include(r => r.Booking)
                .ThenInclude(b => b.Car)
                .OrderByDescending(r => r.Id)
                .ToListAsync();
        }

        public async Task<HandoverReport?> GetByIdAsync(int id)
        {
            return await _context.HandoverReports
                .Include(r => r.Booking)
                .ThenInclude(b => b.User)
                .Include(r => r.Booking)
                .ThenInclude(b => b.Car)
                .FirstOrDefaultAsync(r => r.Id == id);
        }

        public async Task<HandoverReport?> GetByBookingIdAsync(int bookingId)
        {
            return await _context.HandoverReports
                .FirstOrDefaultAsync(r => r.BookingId == bookingId);
        }
    }
}
