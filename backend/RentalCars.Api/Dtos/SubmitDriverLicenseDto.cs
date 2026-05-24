namespace RentalCars.Api.Dtos
{
    public class SubmitDriverLicenseDto
    {
        public string LicenseNumber { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public DateTime DateOfBirth { get; set; }
        public string FrontImageUrl { get; set; } = string.Empty;
        public string BackImageUrl { get; set; } = string.Empty;
    }
}