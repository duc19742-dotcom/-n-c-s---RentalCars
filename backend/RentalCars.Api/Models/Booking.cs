namespace RentalCars.Api.Models
{
    public class Booking
    {
        public int Id
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Timestamp]
        [System.Text.Json.Serialization.JsonIgnore]
        public byte[] RowVersion { get; set; } = [];
        public int UserId
        {
            get; set;
        }
        public User User { get; set; } = null!;
        public int CarId
        {
            get; set;
        }
        public Car Car { get; set; } = null!;
        public DateTime StartDate
        {
            get; set;
        }
        public DateTime EndDate
        {
            get; set;
        }
        public decimal TotalPrice
        {
            get; set;
        }

        // Báo giá được chốt lúc tạo đơn, không đổi theo giá xe hoặc cấu hình sau này.
        public int? HostUserId
        {
            get; set;
        }
        public decimal CommissionAmount
        {
            get; set;
        }
        public decimal CommissionPercent
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Schema.NotMapped] public string AcceptedQuoteFingerprint { get; set; } = "";
        [System.ComponentModel.DataAnnotations.Schema.NotMapped]
        public decimal? ExpectedTotal
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Schema.NotMapped] public string AcceptedPolicyVersion { get; set; } = "";
        [System.Text.Json.Serialization.JsonIgnore] public string RefundBankName { get; set; } = "";
        [System.Text.Json.Serialization.JsonIgnore] public string RefundBankAccount { get; set; } = "";
        [System.Text.Json.Serialization.JsonIgnore] public string RefundAccountHolder { get; set; } = "";
        public string QuoteSnapshot { get; set; } = "";
        public string PromotionCode { get; set; } = "";
        public decimal RentalSubtotal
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
        public decimal ExtraFees
        {
            get; set;
        }
        public DateTime? HoldExpiresAt
        {
            get; set;
        }
        // Đơn đặt nhanh (không qua bước chủ xe duyệt).
        public bool InstantBooked
        {
            get; set;
        }
        // Snapshot cách giữ cọc lúc đặt. "Platform" chỉ còn cho đơn cũ chuyển cọc qua sàn.
        public string DepositMethod { get; set; } = "CashAtPickup";
        // Khách chọn lúc đặt: Deposit (trả trước) hoặc Full (trả hết).
        public string PaymentPlan { get; set; } = "Deposit";
        public DateTime? SecurityCollectedAt
        {
            get; set;
        }
        public DateTime? SecurityReturnedAt
        {
            get; set;
        }
        public string SecurityNote { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public ICollection<EarlyReturnRefund> EarlyReturnRefunds { get; set; } = new List<EarlyReturnRefund>();
        public ICollection<BookingChangeRequest> ChangeRequests { get; set; } = new List<BookingChangeRequest>();
        public ICollection<BookingTransaction> Transactions { get; set; } = new List<BookingTransaction>();
        public ICollection<CancellationRequest> CancellationRequests { get; set; } = new List<CancellationRequest>();
        public ICollection<BookingEvent> Events { get; set; } = new List<BookingEvent>();
        public string Status { get; set; } = "Pending";
        public Contract? Contract
        {
            get; set;
        }
        public HandoverReport? HandoverReport
        {
            get; set;
        }
        public ReturnReport? ReturnReport
        {
            get; set;
        }
        public Payment? Payment
        {
            get; set;
        }
        public string PickupMethod { get; set; } = "AtLocation";
        public string? DeliveryAddress
        {
            get; set;
        }
        public decimal DeliveryFee
        {
            get; set;
        }
        // Điểm giao xe khách chọn trên bản đồ và quãng đường đã dùng để tính phí.
        public double? DeliveryLatitude
        {
            get; set;
        }
        public double? DeliveryLongitude
        {
            get; set;
        }
        public decimal DeliveryKm
        {
            get; set;
        }
    }
}
