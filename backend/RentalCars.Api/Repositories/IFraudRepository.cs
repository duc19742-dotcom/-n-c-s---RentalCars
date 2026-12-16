using RentalCars.Api.Models;
using RentalCars.Api.Services;
namespace RentalCars.Api.Repositories
{
    public interface IFraudRepository
    {
        Task<List<int>> RecentCustomerIdsAsync(DateTime since);
        Task<List<BookingRiskRow>> CustomerBookingsAsync(int userId);
        Task<bool> AlertKeyExistsAsync(string key);
        Task<RiskAlert?> OpenAlertAsync(string rule, int userId, int? bookingId);
        Task<List<string>> ReviewedBookingIdsAsync(string rule, int userId);
        Task<User?> UserForUpdateAsync(int id);
        void AddAlert(RiskAlert alert);
        Task<DocumentFingerprint?> FingerprintAsync(string fileUrl);
        void AddFingerprint(DocumentFingerprint fingerprint);
        Task<List<DocumentFingerprint>> OtherUsersFingerprintsAsync(int userId);
        Task<List<int>> UsersWithLicenseNumberAsync(string normalizedNumber);
        Task<List<string>> DuplicateLicenseNumbersAsync();
        Task<Dictionary<string, HashSet<int>>> SharedBankAccountsAsync();
        Task<List<PendingDocument>> UnscannedDocumentsAsync(int take);
        Task<List<RiskAlert>> ListAsync(string? status, string? severity, string? rule, int? userId);
        Task<RiskAlert?> GetAsync(int id);
        Task<List<RiskAlert>> OpenAlertsForUsersAsync(IReadOnlyCollection<int> userIds);
        Task<Dictionary<string, int>> CountByStatusAsync();
        Task<List<User>> UsersAsync(IReadOnlyCollection<int> ids);
        Task<List<Booking>> BookingsAsync(IReadOnlyCollection<int> ids);
        Task<DriverLicenseVerification?> LicenseAsync(int userId);
        Task<HostProfile?> HostAsync(int userId);
        void RecordAudit(PlatformAudit audit);
        Task SaveAsync();
        void DiscardPending();
    }

    public record PendingDocument(int UserId, string Source, string FileUrl);
}
