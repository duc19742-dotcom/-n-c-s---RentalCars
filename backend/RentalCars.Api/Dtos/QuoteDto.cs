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
