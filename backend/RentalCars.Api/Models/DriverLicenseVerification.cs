namespace RentalCars.Api.Models
{
    public class DriverLicenseVerification
    {
        public int Id
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Timestamp]
        public byte[] RowVersion { get; set; } = [];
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
        public DateTime DateOfBirth
        {
            get; set;
        }

        public string FrontImageUrl { get; set; } = string.Empty;
        public string BackImageUrl { get; set; } = string.Empty;

        public string Status { get; set; } = "Chờ xử lý";
        public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
        public DateTime? ReviewedAt
        {
            get; set;
        }
        public int? ReviewedByUserId
        {
            get; set;
        }
        public string RejectionReason { get; set; } = string.Empty;

        public User? User
        {
            get; set;
        }
    }
}
