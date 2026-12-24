namespace RentalCars.Api.Options
{
    // Các giá trị mặc định chỉ phục vụ thử nghiệm. Đơn vị kinh doanh phải duyệt trước khi mở bán.
    public class RentalPolicyOptions
    {
        public decimal CommissionPercent { get; set; } = 10;
        public string Version { get; set; } = "draft-v1";
        // Thời gian khách thanh toán sau khi đơn được xác nhận (đặt nhanh hoặc chủ xe đã nhận).
        public int HoldMinutes { get; set; } = 60;
        // Chủ xe có tối đa bấy nhiêu giờ để duyệt, nhưng không muộn hơn 2 giờ trước giờ nhận xe.
        public int HostResponseHours { get; set; } = 12;
        // Biên bản giao xe mở trước giờ nhận bấy nhiêu giờ.
        public int HandoverOpenHours { get; set; } = 6;
        // Khách không phản hồi biên bản thì hệ thống tự xác nhận sau số giờ này.
        public int HandoverAutoConfirmHours { get; set; } = 2;
        public int ReturnAutoConfirmHours { get; set; } = 24;
        public int TurnaroundMinutes { get; set; } = 60;
        public decimal DepositPercent { get; set; } = 30;
        // Phí giao xe khi xe chưa khai báo vị trí nên không đo được quãng đường.
        public decimal DeliveryFee { get; set; } = 100000;
        // Phí giao xe theo km (chủ xe có thể đặt riêng cho từng xe).
        public decimal DeliveryFeePerKm { get; set; } = 15000;
        public decimal DeliveryMinFee { get; set; } = 50000;
        public int DeliveryMaxKm { get; set; } = 20;
        // Đường thực tế dài hơn đường chim bay khoảng 1,3 lần.
        public double RoadFactor { get; set; } = 1.3;
        // Quá giờ: miễn phí trong thời gian ân hạn, sau đó tính theo giờ; quá LateFullDayAfterHours giờ thì tính trọn một ngày.
        public decimal LateFeePerHour { get; set; } = 70000;
        public int LateGraceMinutes { get; set; } = 30;
        public int LateFullDayAfterHours { get; set; } = 5;
        // Hủy chuyến: miễn phí trong FreeCancelMinutes phút sau khi thanh toán, sau đó theo bậc thời gian còn lại đến giờ nhận.
        public int FreeCancelMinutes { get; set; } = 60;
        public List<CancelTier> CancelTiers { get; set; } = [];
        public List<CancelTier> EffectiveCancelTiers() => CancelTiers.Count > 0 ? CancelTiers.OrderByDescending(t => t.HoursBefore).ToList() :
        [
            new CancelTier { HoursBefore = 168, FeePercent = 10 },
            new CancelTier { HoursBefore = 48, FeePercent = 50 },
            new CancelTier { HoursBefore = 0, FeePercent = 100 }
        ];
        public int MaxRentalDays { get; set; } = 90;
        // Khách không đến nhận xe: phần trăm tiền giữ chỗ bị giữ lại.
        public decimal NoShowFeePercent { get; set; } = 100;
        public decimal CancellationFeePercent { get; set; } = 0;
        public bool AcceptBookings { get; set; } = true;
        public bool PoliciesApproved { get; set; } = false;
    }
}
