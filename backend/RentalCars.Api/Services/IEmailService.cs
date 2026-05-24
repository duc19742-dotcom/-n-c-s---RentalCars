using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public interface IEmailService
    {
        Task SendOtpEmailAsync(string toEmail, string otpCode);
        Task SendContractEmailAsync(string toEmail, Contract contract, Booking booking, Payment payment);
    }
}