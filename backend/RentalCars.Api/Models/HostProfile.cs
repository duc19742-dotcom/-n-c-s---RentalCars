using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    // Tài khoản khách có thể đăng ký thêm quyền chủ xe; Admin duyệt trước khi xe được công khai.
    public class HostProfile
    {
        public int Id
        {
            get; set;
        }
        public int UserId
        {
            get; set;
        }
        public string DisplayName { get; set; } = "";
        public string PhoneNumber { get; set; } = "";
        public string Status { get; set; } = "Pending";
        public string ReviewNote { get; set; } = "";
        public string BankName { get; set; } = "";
        public string BankAccount { get; set; } = "";
        public string BankAccountHolder { get; set; } = "";
        public string IdentityDocumentUrl { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        [System.ComponentModel.DataAnnotations.Timestamp, JsonIgnore] public byte[] RowVersion { get; set; } = [];
    }
}
