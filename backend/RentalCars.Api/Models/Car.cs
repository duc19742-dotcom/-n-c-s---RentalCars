namespace RentalCars.Api.Models
{
    public class Car
    {
        public int Id
        {
            get; set;
        }
        [System.ComponentModel.DataAnnotations.Timestamp, System.Text.Json.Serialization.JsonIgnore] public byte[] RowVersion { get; set; } = [];
        // Thông số có cấu trúc phục vụ bộ lọc. Null nghĩa là chưa khai báo, không tự suy đoán.
        public int? OwnerUserId
        {
            get; set;
        }
        public string ListingStatus { get; set; } = "Pending";
        public string ListingReviewNote { get; set; } = "";
        // Giấy tờ chỉ truy cập qua API riêng; không trả trong danh sách công khai.
        [System.Text.Json.Serialization.JsonIgnore] public string RegistrationDocumentUrl { get; set; } = "";
        [System.Text.Json.Serialization.JsonIgnore] public string InspectionDocumentUrl { get; set; } = "";
        [System.Text.Json.Serialization.JsonIgnore] public string InsuranceDocumentUrl { get; set; } = "";
        public DateTime? InspectionExpiresOn
        {
            get; set;
        }
        public DateTime? InsuranceExpiresOn
        {
            get; set;
        }
        public string City { get; set; } = "";
        public int? Seats
        {
            get; set;
        }
        public int? Year
        {
            get; set;
        }
        public string Transmission { get; set; } = "";
        public string FuelType { get; set; } = "";
        public int? DailyKmLimit
        {
            get; set;
        }
        public decimal ExtraKmPrice
        {
            get; set;
        }
        public decimal SecurityDeposit
        {
            get; set;
        }
        // Đặt nhanh: đơn bỏ qua bước chủ xe duyệt, chuyển thẳng sang chờ thanh toán.
        public bool InstantBook
        {
            get; set;
        }
        // Cách giữ cọc, do chủ xe nhận trực tiếp lúc giao xe: None, CashAtPickup, Motorbike.
        public string DepositMethod { get; set; } = "CashAtPickup";
        public decimal? WeekendPrice
        {
            get; set;
        }
        // Giá ngày lễ (Tết, 30/4, Quốc khánh...). Null: dùng giá cuối tuần hoặc giá ngày thường.
        public decimal? HolidayPrice
        {
            get; set;
        }
        // Phí trả xe trễ mỗi giờ. Null: dùng mức chung của sàn (RentalPolicy:LateFeePerHour).
        public decimal? LateFeePerHour
        {
            get; set;
        }
        // Giao xe tận nơi: chủ xe bật/tắt, tự đặt đơn giá mỗi km và khoảng cách tối đa. Null: dùng mức chung của sàn.
        public bool DeliveryEnabled { get; set; } = true;
        public decimal? DeliveryFeePerKm
        {
            get; set;
        }
        public int? DeliveryMaxKm
        {
            get; set;
        }
        // Tọa độ chính xác của điểm giao nhận. Khách chỉ thấy vị trí gần đúng cho tới khi đơn được xác nhận.
        public double? Latitude
        {
            get; set;
        }
        public double? Longitude
        {
            get; set;
        }
        public string Brand { get; set; } = string.Empty;
        public string Model { get; set; } = string.Empty;
        public string LicensePlate { get; set; } = string.Empty; // Biển số

        public decimal PricePerDay
        {
            get; set;
        }
        public string Status { get; set; } = "Available";
        public string ImageUrl { get; set; } = string.Empty;
        public ICollection<CarImage> Images { get; set; } = new List<CarImage>();
        public string Characteristics { get; set; } = string.Empty; //Đặc trưng
        public string Description { get; set; } = string.Empty; // Miêu tả
        public string Amenities { get; set; } = string.Empty; //Tiện nghi
        public string Policies { get; set; } = string.Empty; // Chính sách
        public string RentalLocation { get; set; } = string.Empty; // Vị trí
    }
}
