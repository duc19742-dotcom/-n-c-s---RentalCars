namespace RentalCars.Api.Models
{
    // Dấu vân tay ảnh giấy tờ riêng tư: SHA-256 bắt file y hệt, dHash bắt ảnh bị nén/đổi cỡ lại.
    public class DocumentFingerprint
    {
        public int Id
        {
            get; set;
        }
        public int UserId
        {
            get; set;
        }
        // DriverLicenseFront, DriverLicenseBack, HostIdentity, CarRegistration, CarInspection, CarInsurance
        public string Source { get; set; } = "";
        public string FileUrl { get; set; } = "";
        public string Sha256 { get; set; } = "";
        public string PerceptualHash { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
