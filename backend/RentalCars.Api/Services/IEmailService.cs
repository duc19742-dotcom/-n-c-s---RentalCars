using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public interface IEmailService
    {
        Task SendNotificationEmailAsync(string email, string subject, string body);
        Task SendOtpEmailAsync(string toEmail, string otpCode);
        Task SendContractEmailAsync(string toEmail, Contract contract, Booking booking, Payment payment);
    }
}
