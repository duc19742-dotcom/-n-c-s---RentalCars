using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class SendForgotPasswordOtpDto
    {
        [Required]
        [EmailAddress]
        [StringLength(254)]
        public string Email { get; set; } = string.Empty;
    }
}
