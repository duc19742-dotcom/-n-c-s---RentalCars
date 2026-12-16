using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IFraudDetectionService
    {
        // Gọi sau khi lưu thao tác chính; tự bắt lỗi để không chặn người dùng.
        Task OnDriverLicenseSubmittedAsync(int userId, string licenseNumber, params string[] imageUrls);
        Task OnHostRegisteredAsync(int userId, string identityDocumentUrl, string bankAccount);
        Task OnCarDocumentsSavedAsync(int userId, string registrationUrl, string inspectionUrl, string insuranceUrl);
        Task ScanUserAsync(int userId);
        Task<int> ScanAllAsync();
        Task<object> ListAsync(string? status, string? severity, string? rule, int? userId);
        Task<object> DetailsAsync(int id);
        Task<object> SummaryAsync(IReadOnlyCollection<int> userIds);
        Task ReviewAsync(int id, int staffId, bool isAdmin, RiskAlertReviewDto dto);
    }
}
