namespace RentalCars.Api.Dtos
{
    public class QuoteDto
    {
        public string TaxNote { get; set; } = "";
        public string CarName { get; set; } = "";
        public string LicensePlate { get; set; } = "";
        public string CarPolicies { get; set; } = "";
        public string PickupLocation { get; set; } = "";
        public int CarId
        {
            get; set;
        }
        public DateTime StartDate
        {
            get; set;
        }
        public DateTime EndDate
        {
            get; set;
        }
        public int? DailyKmLimit
        {
            get; set;
        }
        public decimal ExtraKmPrice
        {
            get; set;
        }
        public int RentalDays
        {
            get; set;
        }
        public List<decimal> DailyPrices { get; set; } = [];
        // Loại của từng ngày trong DailyPrices: Weekday, Weekend hoặc tên ngày lễ.
        public List<string> DayKinds { get; set; } = [];
        // Phần lẻ dưới một ngày tính theo giờ (ví dụ thuê 25 giờ = 1 ngày + 1 giờ).
        public int ExtraHours
        {
            get; set;
        }
        public decimal ExtraHoursFee
        {
            get; set;
        }
        // Quy định trả trễ đã chốt lúc đặt.
        public decimal LateFeePerHour
        {
            get; set;
        }
        public int LateGraceMinutes
        {
            get; set;
        }
        public int LateFullDayAfterHours
        {
            get; set;
        }
        // Chính sách hủy đã chốt lúc đặt. Đơn cũ không có danh sách này thì vẫn áp dụng CancellationFeePercent.
        public int FreeCancelMinutes
        {
            get; set;
        }
        public List<RentalCars.Api.Options.CancelTier> CancelTiers { get; set; } = [];
        public decimal? DeliveryKm
        {
            get; set;
        }
        public decimal DeliveryFeePerKm
        {
            get; set;
        }
        public decimal CommissionPercent
        {
            get; set;
        }
        public decimal CommissionAmount
        {
            get; set;
        }
        public decimal RentalSubtotal
        {
            get; set;
        }
        public decimal DeliveryFee
        {
            get; set;
        }
        public decimal DepositPercent
        {
            get; set;
        }
        public decimal DiscountAmount
        {
            get; set;
        }
        public string PromotionCode { get; set; } = "";
        public decimal TotalPrice
        {
            get; set;
        }
        public decimal DepositRequired
        {
            get; set;
        }
        public decimal SecurityDepositRequired
        {
            get; set;
        }
        public decimal NoShowFeePercent
        {
            get; set;
        }
        public decimal CancellationFeePercent
        {
            get; set;
        }
        public bool InstantBook
        {
            get; set;
        }
        public string DepositMethod { get; set; } = "CashAtPickup";
        public string Fingerprint { get; set; } = "";
        public string PolicyVersion { get; set; } = "";
        public DateTime ValidUntil
        {
            get; set;
        }
    }
}
