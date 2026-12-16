using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class HostCarDto : CreateCarDto
    {
        public string RowVersion { get; set; } = "";
        [Required, StringLength(500)] public string RegistrationDocumentUrl { get; set; } = "";
        [Required, StringLength(500)] public string InspectionDocumentUrl { get; set; } = "";
        [Required, StringLength(500)] public string InsuranceDocumentUrl { get; set; } = "";
        public DateTime InspectionExpiresOn
        {
            get; set;
        }
        public DateTime InsuranceExpiresOn
        {
            get; set;
        }
    }
}
