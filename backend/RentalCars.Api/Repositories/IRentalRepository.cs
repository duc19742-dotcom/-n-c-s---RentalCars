using RentalCars.Api.Models;
namespace RentalCars.Api.Repositories
{
    public interface IRentalRepository
    {
        Task<Booking?> GetAsync(int bookingId);
        Task<List<Booking>> ListAsync(int userId, bool asHost, bool isAdmin);
        Task<T> ChangeAsync<T>(int bookingId, Func<Booking, Task<T>> change);
        Task AddTurnaroundAsync(Booking booking);
        Task ScheduleRemindersAsync(Booking booking);
        // Thông báo trong web + email cho khách, chủ xe và nhân viên sàn, lưu cùng transaction của đơn.
        void Notify(Booking booking, string message);
        void NotifyHost(Booking booking, string message);
        void NotifyStaff(Booking booking, string message, string link = "", bool adminOnly = false);
        void NotifyUnmatchedTransfer(decimal amount);
        Task<List<HostProfile>> HostsAsync(IReadOnlyCollection<int> userIds);
        Task<List<UserNotification>> NotificationsAsync(int userId);
        Task ReadNotificationAsync(int userId, int notificationId);
        Task ReadAllNotificationsAsync(int userId);
        Task<List<int>> ExpiredIdsAsync();
        Task<HostProfile?> HostAsync(int userId);
        Task<HostPayout?> PayoutAsync(int bookingId);
        Task<bool> ReviewedAsync(int bookingId);
        Task<bool> LicenseEligibleAsync(int userId, int seats, DateTime endDate);
        Task<bool> HasOpenDisputesAsync(int bookingId);
        void RecordBankMovement(int bookingId, string reference, decimal amount, int staffId, string direction);
        void RecordAudit(PlatformAudit audit);
        void AddPayout(HostPayout payout);
        // Quy trình mới: tự xác nhận biên bản quá hạn, chống trùng biên lai webhook, ghi nhận tiền về chưa khớp đơn.
        Task<List<int>> AutoConfirmIdsAsync(DateTime handoverSubmittedBefore, DateTime returnSubmittedBefore);
        Task<bool> BankReferenceExistsAsync(string reference);
        Task SaveAuditAsync(PlatformAudit audit);
        Task<List<PlatformAudit>> UnmatchedTransfersAsync();
        Task<Booking?> LastRefundAccountAsync(int userId);
    }
}
