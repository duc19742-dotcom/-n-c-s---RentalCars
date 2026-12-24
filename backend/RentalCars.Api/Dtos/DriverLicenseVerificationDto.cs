namespace RentalCars.Api.Dtos
{
    public class DriverLicenseVerificationDto
    {
        public int Id
        {
            get; set;
        }
        public int UserId
        {
            get; set;
        }
        public string LicenseClass { get; set; } = "";
        public DateTime? ExpiresOn
        {
            get; set;
        }
        public int? ApprovedMaxSeats
        {
            get; set;
        }
        public string LicenseNumber { get; set; } = string.Empty;
        public string FullName { get; set; } = string.Empty;
        public DateTime? DateOfBirth
        {
            get; set;
        }
        public string FrontImageUrl { get; set; } = string.Empty;
        public string BackImageUrl { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
        public DateTime SubmittedAt
        {
            get; set;
        }
        public DateTime? ReviewedAt
        {
            get; set;
        }
        public string RejectionReason { get; set; } = string.Empty;
        public string UserEmail { get; set; } = string.Empty;
    }
}
