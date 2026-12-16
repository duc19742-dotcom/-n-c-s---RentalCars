using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
using RentalCars.Api.Services;
namespace RentalCars.Api.Repositories
{
    public class FraudRepository : IFraudRepository
    {
        private readonly AppDbContext _context;
        public FraudRepository(AppDbContext context)
        {
            _context = context;
        }

        public Task<List<int>> RecentCustomerIdsAsync(DateTime since)
            => _context.Bookings.Where(b => b.CreatedAt >= since).Select(b => b.UserId).Distinct().ToListAsync();

        // Hủy do chủ xe từ chối không tính cho khách: chỉ đếm yêu cầu hủy do chính khách gửi.
        public Task<List<BookingRiskRow>> CustomerBookingsAsync(int userId)
            => _context.Bookings.AsNoTracking().Where(b => b.UserId == userId)
                .Select(b => new BookingRiskRow(b.Id, b.CarId, b.Status, b.StartDate, b.EndDate, b.TotalPrice, b.CreatedAt,
                    b.CancellationRequests.Any(c => c.RequestedByUserId == b.UserId && c.Status != "Rejected"),
                    b.Transactions.Count(t => t.Kind == "Overpayment")))
                .ToListAsync();

        public Task<bool> AlertKeyExistsAsync(string key) => _context.RiskAlerts.AnyAsync(a => a.DedupeKey == key);

        public Task<RiskAlert?> OpenAlertAsync(string rule, int userId, int? bookingId)
            => _context.RiskAlerts.Where(a => a.Rule == rule && a.UserId == userId && a.BookingId == bookingId && (a.Status == "Open" || a.Status == "InReview"))
                .OrderByDescending(a => a.Id).FirstOrDefaultAsync();

        public Task<List<string>> ReviewedBookingIdsAsync(string rule, int userId)
            => _context.RiskAlerts.Where(a => a.Rule == rule && a.UserId == userId && (a.Status == "Confirmed" || a.Status == "Dismissed"))
                .Select(a => a.RelatedBookingIds).ToListAsync();

        public Task<User?> UserForUpdateAsync(int id) => _context.Users.FirstOrDefaultAsync(u => u.Id == id);

        public void AddAlert(RiskAlert alert) => _context.RiskAlerts.Add(alert);

        public Task<DocumentFingerprint?> FingerprintAsync(string fileUrl) => _context.DocumentFingerprints.FirstOrDefaultAsync(f => f.FileUrl == fileUrl);

        public void AddFingerprint(DocumentFingerprint fingerprint) => _context.DocumentFingerprints.Add(fingerprint);

        public Task<List<DocumentFingerprint>> OtherUsersFingerprintsAsync(int userId)
            => _context.DocumentFingerprints.AsNoTracking().Where(f => f.UserId != userId && f.Sha256 != "").ToListAsync();

        public Task<List<int>> UsersWithLicenseNumberAsync(string normalizedNumber)
            => _context.DriverLicenseVerifications.Where(v => v.LicenseNumber.Replace(" ", "").ToUpper() == normalizedNumber)
                .Select(v => v.UserId).Distinct().ToListAsync();

        public Task<List<string>> DuplicateLicenseNumbersAsync()
            => _context.DriverLicenseVerifications.Where(v => v.LicenseNumber != "")
                .GroupBy(v => v.LicenseNumber.Replace(" ", "").ToUpper())
                .Where(g => g.Count() > 1).Select(g => g.Key).ToListAsync();

        // Gộp tài khoản ngân hàng nhận tiền của chủ xe và tài khoản nhận hoàn của khách.
        public async Task<Dictionary<string, HashSet<int>>> SharedBankAccountsAsync()
        {
            var hostRows = await _context.HostProfiles.Where(h => h.BankAccount != "")
                .Select(h => new { Account = h.BankAccount, h.UserId }).ToListAsync();
            var refundRows = await _context.Bookings.Where(b => b.RefundBankAccount != "")
                .Select(b => new { Account = b.RefundBankAccount, b.UserId }).Distinct().ToListAsync();
            return hostRows.Concat(refundRows)
                .GroupBy(r => r.Account.Replace(" ", ""))
                .Select(g => new { g.Key, Users = g.Select(x => x.UserId).ToHashSet() })
                .Where(g => g.Users.Count > 1)
                .ToDictionary(g => g.Key, g => g.Users);
        }

        public async Task<List<PendingDocument>> UnscannedDocumentsAsync(int take)
        {
            var scanned = _context.DocumentFingerprints.Select(f => f.FileUrl);
            var result = new List<PendingDocument>();
            var licenses = await _context.DriverLicenseVerifications
                .Where(v => (v.FrontImageUrl != "" && !scanned.Contains(v.FrontImageUrl)) || (v.BackImageUrl != "" && !scanned.Contains(v.BackImageUrl)))
                .Select(v => new { v.UserId, v.FrontImageUrl, v.BackImageUrl }).Take(take).ToListAsync();
            foreach (var v in licenses)
            {
                result.Add(new PendingDocument(v.UserId, "DriverLicenseFront", v.FrontImageUrl));
                result.Add(new PendingDocument(v.UserId, "DriverLicenseBack", v.BackImageUrl));
            }
            var hosts = await _context.HostProfiles.Where(h => h.IdentityDocumentUrl != "" && !scanned.Contains(h.IdentityDocumentUrl))
                .Select(h => new { h.UserId, h.IdentityDocumentUrl }).Take(take).ToListAsync();
            result.AddRange(hosts.Select(h => new PendingDocument(h.UserId, "HostIdentity", h.IdentityDocumentUrl)));
            var cars = await _context.Cars.Where(c => c.OwnerUserId != null &&
                    ((c.RegistrationDocumentUrl != "" && !scanned.Contains(c.RegistrationDocumentUrl)) ||
                     (c.InspectionDocumentUrl != "" && !scanned.Contains(c.InspectionDocumentUrl)) ||
                     (c.InsuranceDocumentUrl != "" && !scanned.Contains(c.InsuranceDocumentUrl))))
                .Select(c => new { UserId = c.OwnerUserId!.Value, c.RegistrationDocumentUrl, c.InspectionDocumentUrl, c.InsuranceDocumentUrl })
                .Take(take).ToListAsync();
            foreach (var c in cars)
            {
                result.Add(new PendingDocument(c.UserId, "CarRegistration", c.RegistrationDocumentUrl));
                result.Add(new PendingDocument(c.UserId, "CarInspection", c.InspectionDocumentUrl));
                result.Add(new PendingDocument(c.UserId, "CarInsurance", c.InsuranceDocumentUrl));
            }
            return result.Where(d => d.FileUrl != "").DistinctBy(d => d.FileUrl).ToList();
        }

        public Task<List<RiskAlert>> ListAsync(string? status, string? severity, string? rule, int? userId)
            => _context.RiskAlerts.AsNoTracking()
                .Where(a => (status == null || a.Status == status) && (severity == null || a.Severity == severity) &&
                            (rule == null || a.Rule == rule) && (userId == null || a.UserId == userId))
                .OrderBy(a => a.Status == "Open" ? 0 : a.Status == "InReview" ? 1 : 2)
                .ThenByDescending(a => a.Severity == "High" ? 3 : a.Severity == "Medium" ? 2 : 1)
                .ThenByDescending(a => a.LastDetectedAt).Take(200).ToListAsync();

        public Task<RiskAlert?> GetAsync(int id) => _context.RiskAlerts.FirstOrDefaultAsync(a => a.Id == id);

        public Task<List<RiskAlert>> OpenAlertsForUsersAsync(IReadOnlyCollection<int> userIds)
            => _context.RiskAlerts.AsNoTracking().Where(a => userIds.Contains(a.UserId) && (a.Status == "Open" || a.Status == "InReview")).ToListAsync();

        public Task<Dictionary<string, int>> CountByStatusAsync()
            => _context.RiskAlerts.GroupBy(a => a.Status).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(g => g.Key, g => g.Count);

        public Task<List<User>> UsersAsync(IReadOnlyCollection<int> ids) => _context.Users.AsNoTracking().Where(u => ids.Contains(u.Id)).ToListAsync();

        public Task<List<Booking>> BookingsAsync(IReadOnlyCollection<int> ids)
            => _context.Bookings.AsNoTracking().Include(b => b.Car).Where(b => ids.Contains(b.Id)).OrderByDescending(b => b.Id).ToListAsync();

        public Task<DriverLicenseVerification?> LicenseAsync(int userId) => _context.DriverLicenseVerifications.AsNoTracking().FirstOrDefaultAsync(v => v.UserId == userId);

        public Task<HostProfile?> HostAsync(int userId) => _context.HostProfiles.AsNoTracking().FirstOrDefaultAsync(h => h.UserId == userId);

        public void RecordAudit(PlatformAudit audit) => _context.PlatformAudits.Add(audit);

        public Task SaveAsync() => _context.SaveChangesAsync();

        // Lỗi khi quét không được làm hỏng thao tác chính của người dùng: bỏ các bản ghi quét chưa lưu.
        public void DiscardPending()
        {
            foreach (var entry in _context.ChangeTracker.Entries().Where(e => e.Entity is RiskAlert or DocumentFingerprint && e.State != EntityState.Unchanged).ToList())
                entry.State = EntityState.Detached;
        }
    }
}
