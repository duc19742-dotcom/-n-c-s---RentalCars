using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class SubmitDriverLicenseDto
    {
        [Required, StringLength(20)] public string LicenseClass { get; set; } = "";
        public DateTime ExpiresOn
        {
            get; set;
        }
        [Required]
        [StringLength(500)]
        public string LicenseNumber { get; set; } = string.Empty;
        [Required]
        [StringLength(500)]
        public string FullName { get; set; } = string.Empty;
        public DateTime DateOfBirth
        {
            get; set;
        }
        [Required]
        [StringLength(500)]
        public string FrontImageUrl { get; set; } = string.Empty;
        [Required]
        [StringLength(500)]
        public string BackImageUrl { get; set; } = string.Empty;
    }
}
