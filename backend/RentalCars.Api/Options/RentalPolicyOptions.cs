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
        public decimal DeliveryFee { get; set; } = 100000;
        public int MaxRentalDays { get; set; } = 90;
        public decimal NoShowFeePercent { get; set; } = 0;
        public decimal CancellationFeePercent { get; set; } = 0;
        public bool AcceptBookings { get; set; } = true;
        public bool PoliciesApproved { get; set; } = false;
    }
}
