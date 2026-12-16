using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class RiskAlertReviewDto
    {
        // InReview: nhận kiểm tra; Confirmed: xác nhận bất thường; Dismissed: không có vi phạm.
        [Required, RegularExpression("^(InReview|Confirmed|Dismissed)$")] public string Status { get; set; } = "InReview";
        [StringLength(2000)] public string Note { get; set; } = "";
        // Chỉ Admin: khóa tài khoản liên quan khi xác nhận gian lận.
        public bool LockAccount
        {
            get; set;
        }
    }
}
