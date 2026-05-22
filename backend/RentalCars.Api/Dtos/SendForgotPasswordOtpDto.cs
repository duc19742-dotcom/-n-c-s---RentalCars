using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class SendForgotPasswordOtpDto
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = string.Empty;
    }
}