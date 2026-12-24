using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateBookingDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "CarId phải lớn hơn 0")]
        public int CarId
        {
            get; set;
        }

        [Required(ErrorMessage = "Bắt buộc nhập ngày bắt đầu")]
        public DateTime StartDate
        {
            get; set;
        }

        [Required(ErrorMessage = "Bắt buộc nhập ngày kết thúc")]
        public DateTime EndDate
        {
            get; set;
        }
        [StringLength(24)] public string PromotionCode { get; set; } = "";
        public decimal? ExpectedTotal
        {
            get; set;
        }
        public string QuoteFingerprint { get; set; } = "";
        public string PolicyVersion { get; set; } = "";
        public bool AcceptedTerms
        {
            get; set;
        }
        [RegularExpression("^(AtLocation|Delivery)$")]
        public string PickupMethod { get; set; } = "AtLocation";
        [RegularExpression("^(Deposit|Full)$")]
        public string PaymentPlan { get; set; } = "Deposit";
        // Tài khoản nhận hoàn (không bắt buộc), khai luôn lúc đặt để không phải quay lại.
        [StringLength(100)] public string RefundBankName { get; set; } = "";
        [RegularExpression(@"^([0-9]{6,30})?$")] public string RefundBankAccount { get; set; } = "";
        [StringLength(150)] public string RefundAccountHolder { get; set; } = "";
        [StringLength(500)]
        public string? DeliveryAddress
        {
            get; set;
        }
        // Điểm giao xe khách chọn trên bản đồ, dùng để tính phí theo km.
        [Range(-90, 90)]
        public double? DeliveryLatitude
        {
            get; set;
        }
        [Range(-180, 180)]
        public double? DeliveryLongitude
        {
            get; set;
        }
    }
}
