using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    public class PaymentRepository : IPaymentRepository
    {
        private readonly AppDbContext _context;

        public PaymentRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Payment> AddAsync(Payment payment)
        {
            var booking = await _context.Bookings.FindAsync(payment.BookingId);
            if (booking == null || (booking.Status != "Pending" && booking.Status != "Confirmed"))
                throw new RentalCars.Api.Services.BusinessRuleException("Booking không thể tạo thanh toán");
            _context.Entry(booking).Property(b => b.Status).IsModified = true;
            _context.Payments.Add(payment);
            await _context.SaveChangesAsync();
            return payment;
        }

        public async Task<Payment?> GetByIdAsync(int id)
        {
            return await _context.Payments
                .Include(p => p.Booking)
                .ThenInclude(b => b.User)
                .Include(p => p.Booking)
                .ThenInclude(b => b.Contract)
                .Include(p => p.Booking)
                .ThenInclude(b => b.Car)
                .FirstOrDefaultAsync(p => p.Id == id);
        }

        public async Task<Payment?> GetByBookingIdAsync(int bookingId)
        {
            return await _context.Payments
                .Include(p => p.Booking)
                .ThenInclude(b => b.User)
                .Include(p => p.Booking)
                .ThenInclude(b => b.Contract)
                .Include(p => p.Booking)
                .ThenInclude(b => b.Car)
                .FirstOrDefaultAsync(p => p.BookingId == bookingId);
        }

        public async Task<List<Payment>> GetAllAsync()
        {
            return await _context.Payments
                .Include(p => p.Booking)
                .ThenInclude(b => b.User)
                .Include(p => p.Booking)
                .ThenInclude(b => b.Contract)
                .Include(p => p.Booking)
                .ThenInclude(b => b.Car)
                .OrderByDescending(p => p.Id)
                .ToListAsync();
        }

        public async Task UpdateAsync(Payment payment)
        {
            if (payment.Booking != null)
                _context.Entry(payment.Booking).Property(b => b.Status).IsModified = true;
            if (payment.Booking?.Contract != null && payment.Booking.Contract.Id == 0)
                _context.Contracts.Add(payment.Booking.Contract);
            _context.Entry(payment).State = EntityState.Modified;
            await _context.SaveChangesAsync();
        }
    }
}
