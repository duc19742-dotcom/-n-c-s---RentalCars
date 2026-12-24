using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class HostCarDto : CreateCarDto
    {
        public string RowVersion { get; set; } = "";
        // Giấy tờ bắt buộc khi xe cần duyệt; HostService kiểm tra vì chủ xe chỉ đổi giá thì không phải tải lại.
        [StringLength(500)] public string RegistrationDocumentUrl { get; set; } = "";
        [StringLength(500)] public string InspectionDocumentUrl { get; set; } = "";
        [StringLength(500)] public string InsuranceDocumentUrl { get; set; } = "";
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
