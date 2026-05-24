using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Models;
using RentalCars.Api.Data;

namespace RentalCars.Api.Repositories
{
    public class BookingRepository : IBookingRepository
    {
        private readonly AppDbContext _context;

        public BookingRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<Booking> AddAsync(Booking booking)
        {
            _context.Bookings.Add(booking);
            await _context.SaveChangesAsync();
            return booking;
        }

        public async Task<List<Booking>> GetByUserIdAsync(int userId)
        {
            return await _context.Bookings.Include(b => b.Car).Where(b => b.UserId == userId).ToListAsync();
        }

        public async Task<List<Booking>> GetAllAsync() // trả toàn bộ booking
        {
            return await _context.Bookings // Truy vấn
                .Include(b => b.Car) // lấy thông tin xe
                .Include(b => b.User) // lấy thông tin user
                .OrderByDescending(b => b.Id)
                .ToListAsync(); // chuyển kq thành dsach
        }

        public async Task<Booking?> UpdateStatusAsync(int id, string status)
        {
            var booking = await _context.Bookings
                .Include(b => b.Car)
                .FirstOrDefaultAsync(b => b.Id == id);

            if (booking == null)
        {
                return null;
        }

         booking.Status = status;

        await _context.SaveChangesAsync();
        return booking;
        }

     public async Task<Booking?> CancelByUserAsync(int bookingId, int userId)
        {
        var booking = await _context.Bookings
            .Include(b => b.Car)
            .FirstOrDefaultAsync(b => b.Id == bookingId && b.UserId == userId);

        if (booking == null)
        {
            return null;
        }

        if (booking.Status == "Cancelled")
        {
            return booking;
        }

        booking.Status = "Cancelled";

        await _context.SaveChangesAsync();
        return booking;
    }

        public async Task<bool> HasOverlappingBookingAsync(int carId, DateTime startDate, DateTime endDate)
        {
            return await _context.Bookings.AnyAsync(b =>
                b.CarId == carId && //check đúng xe đó
                b.Status != "Cancelled" && //xe nào đã hủy thì không tính
                startDate < b.EndDate &&
                endDate > b.StartDate
                );// Công thức trùng lịch đặt xe
        }

        public async Task<Booking?> GetByIdAsync(int id)
        {
            return await _context.Bookings
                .Include(b => b.User)
                .Include(b => b.Car)
                .FirstOrDefaultAsync(b => b.Id == id);
        }

        public async Task<bool> DeleteCancelledAsync(int id)
        {
            var booking = await _context.Bookings
                .FirstOrDefaultAsync(b => b.Id == id);

            if (booking == null || booking.Status != "Cancelled")
            {
                return false;
            }

            _context.Bookings.Remove(booking);
            await _context.SaveChangesAsync();

            return true;
        }
        
    }
}