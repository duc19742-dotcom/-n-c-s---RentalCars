namespace RentalCars.Api.Services
{
    public interface IEmailService
    {
        // page: trang trong web mà nút trong thư mở tới, ví dụ "trip.html?id=12".
        Task SendNotificationEmailAsync(string email, string subject, string body, string? page = null);
        Task SendOtpEmailAsync(string toEmail, string otpCode);
    }
}
