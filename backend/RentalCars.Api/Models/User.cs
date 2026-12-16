using System.Text.Json.Serialization;

namespace RentalCars.Api.Models
{
    public class User
    {
        public int Id
        {
            get; set;
        }
        public string FullName { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        [JsonIgnore]
        public string PasswordHash { get; set; } = string.Empty;
        [JsonIgnore]
        public int TokenVersion
        {
            get; set;
        }
        public bool IsActive { get; set; } = true;
        public string Role { get; set; } = "User";
        public string PhoneNumber { get; set; } = string.Empty;
        public DateTime? DateOfBirth
        {
            get; set;
        }
        public string Gender { get; set; } = string.Empty;
        public string AvatarUrl { get; set; } = string.Empty;
        public string Address { get; set; } = string.Empty;
        public bool IsDriverLicenseVerified { get; set; } = false;
        public string DriverLicenseStatus { get; set; } = "Chưa nộp";
    }
}
