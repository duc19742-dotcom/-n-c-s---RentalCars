using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
namespace RentalCars.Api.Services
{
    public class Notifier : INotifier
    {
        private readonly AppDbContext _context;
        public Notifier(AppDbContext context)
        {
            _context = context;
        }
        public static bool IsEmail(string? address) => !string.IsNullOrWhiteSpace(address) && address.Contains('@') && System.Net.Mail.MailAddress.TryCreate(address, out _);

        public void ToUser(int userId, string message, int? bookingId = null, string link = "", bool email = true)
        {
            var address = email ? _context.Users.AsNoTracking().Where(u => u.Id == userId && u.IsActive).Select(u => u.Email).FirstOrDefault() : null;
            Add(userId, address, message, bookingId, link);
        }

        public void ToStaff(string message, int? bookingId = null, string link = "", bool adminOnly = false)
        {
            var staff = _context.Users.AsNoTracking().Where(u => u.IsActive && (u.Role == "Admin" || !adminOnly && u.Role == "Employee"))
                .Select(u => new { u.Id, u.Email }).ToList();
            foreach (var person in staff)
                Add(person.Id, person.Email, message, bookingId, link);
        }

        private void Add(int userId, string? address, string message, int? bookingId, string link)
        {
            _context.UserNotifications.Add(new UserNotification { UserId = userId, BookingId = bookingId, Message = message, Link = link });
            if (IsEmail(address))
                _context.EmailOutboxes.Add(new EmailOutbox
                {
                    BookingId = bookingId,
                    Recipient = address!,
                    Subject = bookingId == null ? "Rental Cars - thông báo mới" : $"Rental Cars - chuyến #{bookingId}",
                    Body = message
                });
        }
        public Task SaveAsync() => _context.SaveChangesAsync();
    }
}
