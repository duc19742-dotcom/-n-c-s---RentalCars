using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public class EmailOutboxRepository : IEmailOutboxRepository
    {
        private readonly AppDbContext _context;
        public EmailOutboxRepository(AppDbContext context)
        {
            _context = context;
        }
        public async Task<List<EmailOutbox>> ClaimAsync()
        {
            var now = DateTime.UtcNow;
            await _context.EmailOutboxes.Where(e => e.Kind.StartsWith("Reminder") && e.Status == "Pending" &&
                _context.Bookings.Any(b => b.Id == e.BookingId && (b.Status == "Cancelled" || b.Status == "Expired" || b.Status == "Completed")))
                .ExecuteUpdateAsync(s => s.SetProperty(e => e.Status, "Cancelled"));
            var ids = await _context.EmailOutboxes.Where(e => e.Attempts < 8 && e.NextAttemptAt <= now && (e.Status == "Pending" || e.Status == "Sending" && e.LeaseExpiresAt < now))
                .OrderBy(e => e.Id).Select(e => e.Id).Take(5).ToListAsync();
            var claimed = new List<EmailOutbox>();
            foreach (var id in ids)
            {
                // UPDATE có điều kiện là thao tác nhận việc nguyên tử, tránh hai worker cùng nhận một email.
                var rows = await _context.EmailOutboxes.Where(e => e.Id == id && (e.Status == "Pending" || e.Status == "Sending" && e.LeaseExpiresAt < now))
                    .ExecuteUpdateAsync(s => s.SetProperty(e => e.Status, "Sending").SetProperty(e => e.LeaseExpiresAt, now.AddMinutes(10)).SetProperty(e => e.Attempts, e => e.Attempts + 1));
                if (rows == 1)
                    claimed.Add((await _context.EmailOutboxes.AsNoTracking().FirstAsync(e => e.Id == id)));
            }
            return claimed;
        }
        public async Task FinishAsync(int id, bool sent)
        {
            var email = await _context.EmailOutboxes.FindAsync(id);
            if (email == null)
                return;
            email.Status = sent ? "Sent" : email.Attempts >= 8 ? "Failed" : "Pending";
            email.SentAt = sent ? DateTime.UtcNow : null;
            email.LeaseExpiresAt = null;
            email.NextAttemptAt = DateTime.UtcNow.AddMinutes(Math.Min(120, Math.Pow(2, email.Attempts)));
            await _context.SaveChangesAsync();
        }
    }
}
