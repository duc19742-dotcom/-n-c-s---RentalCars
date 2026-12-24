using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
using RentalCars.Api.Services;
namespace RentalCars.Api.Repositories
{
    public class RentalRepository : IRentalRepository
    {
        private readonly AppDbContext _context;
        private readonly RentalCars.Api.Options.RentalPolicyOptions _policy;
        private readonly INotifier _notifier;
        public RentalRepository(AppDbContext context, Microsoft.Extensions.Options.IOptions<RentalCars.Api.Options.RentalPolicyOptions> policy, INotifier notifier)
        {
            _context = context;
            _notifier = notifier;
            _policy = policy.Value;
        }
        private IQueryable<Booking> Details() => _context.Bookings.Include(b => b.Car).Include(b => b.User)
            .Include(b => b.Payment).Include(b => b.Contract).Include(b => b.HandoverReport).Include(b => b.ReturnReport)
            .Include(b => b.EarlyReturnRefunds).Include(b => b.ChangeRequests).Include(b => b.Transactions).Include(b => b.CancellationRequests).Include(b => b.Events).AsSplitQuery();
        public Task<Booking?> GetAsync(int id) => Details().FirstOrDefaultAsync(b => b.Id == id);
        public Task<List<Booking>> ListAsync(int userId, bool asHost, bool isAdmin) => Details()
            .Where(b => isAdmin || (asHost ? b.HostUserId == userId : b.UserId == userId)).OrderByDescending(b => b.Id).Take(300).ToListAsync();
        // Khóa booking trước khi thay đổi tiền/trạng thái. Callback chỉ thay đổi entity, không tự SaveChanges.
        // Transaction bao gồm giao dịch tiền + booking + lịch sử + thông báo, tránh lưu dở dang.
        public async Task<T> ChangeAsync<T>(int id, Func<Booking, Task<T>> change)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();
            // Thứ tự khóa thống nhất: xe trước, booking sau, giống luồng đặt xe và chặn lịch.
            var carId = await _context.Bookings.Where(b => b.Id == id).Select(b => (int?)b.CarId).FirstOrDefaultAsync();
            if (carId == null)
                throw new BusinessRuleException("Không tìm thấy booking");
            await _context.Cars.FromSqlInterpolated($"SELECT * FROM Cars WITH (UPDLOCK, HOLDLOCK) WHERE Id = {carId}").AsNoTracking().SingleAsync();
            var exists = await _context.Bookings.FromSqlInterpolated($"SELECT * FROM Bookings WITH (UPDLOCK, HOLDLOCK) WHERE Id = {id}").AsNoTracking().AnyAsync();
            if (!exists)
                throw new BusinessRuleException("Không tìm thấy booking");
            var booking = (await GetAsync(id))!;
            var result = await change(booking);
            // Buộc tăng rowversion cả khi chỉ thêm giao dịch con.
            _context.Entry(booking).Property(b => b.Status).IsModified = true;
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
            return result;
        }
        public Task AddTurnaroundAsync(Booking b)
        {
            if (_policy.TurnaroundMinutes > 0)
                _context.CarAvailabilityBlocks.Add(new CarAvailabilityBlock { CarId = b.CarId, StartDate = RentalClock.VietnamNow, EndDate = RentalClock.VietnamNow.AddMinutes(_policy.TurnaroundMinutes), Reason = $"Vệ sinh sau chuyến #{b.Id}", CreatedByUserId = b.HostUserId ?? 0 });
            return Task.CompletedTask;
        }
        public async Task ScheduleRemindersAsync(Booking b)
        {
            var old = await _context.EmailOutboxes.Where(e => e.BookingId == b.Id && e.Kind.StartsWith("Reminder") && e.Status == "Pending").ToListAsync();
            foreach (var e in old)
                e.Status = "Superseded";
            foreach (var item in new[] { (Kind: "ReminderPickup", At: b.StartDate, Text: "Sắp đến giờ nhận xe"), (Kind: "ReminderReturn", At: b.EndDate, Text: "Sắp đến giờ trả xe, hãy kiểm tra lịch hoặc xin gia hạn") })
                if ((item.Kind != "ReminderPickup" || b.Status == "Confirmed") && Notifier.IsEmail(b.User.Email))
                    _context.EmailOutboxes.Add(new EmailOutbox
                    {
                        BookingId = b.Id,
                        Kind = item.Kind,
                        Recipient = b.User.Email,
                        Subject = $"Rental Cars - nhắc lịch #{b.Id}",
                        Body = item.Text + ". Vui lòng đăng nhập để xem giờ hẹn theo giờ Việt Nam.",
                        NextAttemptAt = DateTime.SpecifyKind(item.At.AddHours(-9), DateTimeKind.Utc)
                    });
        }
        public void Notify(Booking b, string message)
        {
            _notifier.ToUser(b.UserId, message, b.Id);
        }
        public void NotifyHost(Booking b, string message)
        {
            if (b.HostUserId != null)
                _notifier.ToUser(b.HostUserId.Value, message, b.Id);
        }
        public void NotifyStaff(Booking b, string message, string link = "", bool adminOnly = false) => _notifier.ToStaff(message, b.Id, link, adminOnly);
        public void NotifyUnmatchedTransfer(decimal amount) => _notifier.ToStaff($"Có {amount:N0} ₫ chuyển vào nhưng không khớp đơn nào.", null, "./admin-reconcile.html");
        public Task<List<HostProfile>> HostsAsync(IReadOnlyCollection<int> userIds) => _context.HostProfiles.AsNoTracking().Where(h => userIds.Contains(h.UserId)).ToListAsync();
        public Task<List<UserNotification>> NotificationsAsync(int id) => _context.UserNotifications.Where(n => n.UserId == id).OrderByDescending(n => n.Id).Take(100).ToListAsync();
        public async Task ReadNotificationAsync(int userId, int id)
        {
            await _context.UserNotifications.Where(n => n.Id == id && n.UserId == userId).ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        }
        public async Task ReadAllNotificationsAsync(int userId)
        {
            await _context.UserNotifications.Where(n => n.UserId == userId && !n.IsRead).ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        }
        public Task<List<int>> ExpiredIdsAsync() => _context.Bookings.Where(b => b.HoldExpiresAt <= DateTime.UtcNow &&
            (b.Status == "Pending" || b.Status == "AwaitingDeposit") && !b.Transactions.Any(t => t.Status == "PendingConfirmation" || t.Status == "Paid") &&
            (b.Payment == null || b.Payment.Status != "PendingConfirmation" && b.Payment.Status != "Paid"))
            .Select(b => b.Id).Take(100).ToListAsync();
        public Task<HostProfile?> HostAsync(int userId) => _context.HostProfiles.FirstOrDefaultAsync(h => h.UserId == userId);
        public Task<bool> ReviewedAsync(int bookingId) => _context.CarReviews.AnyAsync(r => r.BookingId == bookingId);
        public Task<HostPayout?> PayoutAsync(int id) => _context.HostPayouts.FirstOrDefaultAsync(p => p.BookingId == id);
        public Task<bool> LicenseEligibleAsync(int userId, int seats, DateTime endDate) => _context.DriverLicenseVerifications.AnyAsync(v => v.UserId == userId && v.Status == "Approved" && v.ExpiresOn >= endDate.Date && v.ApprovedMaxSeats >= seats && v.User != null && v.User.IsActive && v.User.IsDriverLicenseVerified);
        public Task<bool> HasOpenDisputesAsync(int id) => _context.SupportTickets.AnyAsync(t => t.BookingId == id && t.Category == "Dispute" && t.Status != "Resolved");
        public void RecordBankMovement(int id, string reference, decimal amount, int staffId, string direction) => _context.BankMovements.Add(new BankMovement { BookingId = id, Reference = reference.Trim().ToUpperInvariant(), Amount = amount, RecordedByUserId = staffId, Direction = direction });
        public void RecordAudit(PlatformAudit audit) => _context.PlatformAudits.Add(audit);
        public void AddPayout(HostPayout payout) => _context.HostPayouts.Add(payout);
        public Task<List<int>> AutoConfirmIdsAsync(DateTime handoverSubmittedBefore, DateTime returnSubmittedBefore) => _context.Bookings
            .Where(b => (b.Status == "AwaitingHandoverConfirmation" && b.HandoverReport != null && b.HandoverReport.ActualAt <= handoverSubmittedBefore) ||
                (b.Status == "AwaitingReturnConfirmation" && b.ReturnReport != null && b.ReturnReport.ActualAt <= returnSubmittedBefore))
            .Select(b => b.Id).Take(100).ToListAsync();
        public Task<bool> BankReferenceExistsAsync(string reference)
        {
            var normalized = reference.Trim().ToUpperInvariant();
            return _context.BankMovements.AnyAsync(m => m.Reference == normalized);
        }
        public async Task SaveAuditAsync(PlatformAudit audit)
        {
            _context.PlatformAudits.Add(audit);
            await _context.SaveChangesAsync();
        }
        public Task<List<PlatformAudit>> UnmatchedTransfersAsync() => _context.PlatformAudits
            .Where(a => a.EntityType == "BankTransfer" && a.Action == "Unmatched").OrderByDescending(a => a.Id).Take(100).ToListAsync();
        public Task<Booking?> LastRefundAccountAsync(int userId) => _context.Bookings.AsNoTracking()
            .Where(b => b.UserId == userId && b.RefundBankAccount != "").OrderByDescending(b => b.Id).FirstOrDefaultAsync();
    }
}
