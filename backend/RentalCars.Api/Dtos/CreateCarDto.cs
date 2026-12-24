using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateCarDto
    {
        // Thông số có cấu trúc phục vụ bộ lọc. Null nghĩa là chưa khai báo, không tự suy đoán.
        public string City { get; set; } = "";
        [Range(2, 45)]
        public int? Seats
        {
            get; set;
        }
        [Range(1990, 2100)]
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
        [Range(typeof(decimal), "0", "1000000000")]
        public decimal ExtraKmPrice
        {
            get; set;
        }
        [Range(typeof(decimal), "0", "1000000000")]
        public decimal SecurityDeposit
        {
            get; set;
        }
        public bool InstantBook
        {
            get; set;
        }
        [RegularExpression("^(None|CashAtPickup|Motorbike)$")]
        public string DepositMethod { get; set; } = "CashAtPickup";
        [Range(typeof(decimal), "0", "1000000000")]
        public decimal? WeekendPrice
        {
            get; set;
        }
        [Range(typeof(decimal), "0", "1000000000")]
        public decimal? HolidayPrice
        {
            get; set;
        }
        [Range(typeof(decimal), "0", "10000000")]
        public decimal? LateFeePerHour
        {
            get; set;
        }
        public bool DeliveryEnabled { get; set; } = true;
        [Range(typeof(decimal), "0", "1000000")]
        public decimal? DeliveryFeePerKm
        {
            get; set;
        }
        [Range(1, 200)]
        public int? DeliveryMaxKm
        {
            get; set;
        }
        [Range(-90, 90)]
        public double? Latitude
        {
            get; set;
        }
        [Range(-180, 180)]
        public double? Longitude
        {
            get; set;
        }
        [Required(ErrorMessage = "Brand is required")]
        public string Brand { get; set; } = string.Empty;

        [Required(ErrorMessage = "Model is required")]
        public string Model { get; set; } = string.Empty;
        [Required(ErrorMessage = "License plate is required")]
        [StringLength(32)]
        public string LicensePlate { get; set; } = string.Empty;

        [Range(1, 100000000, ErrorMessage = "PricePerDay must be greater than 0")]
        public decimal PricePerDay
        {
            get; set;
        }

        [Required(ErrorMessage = "Status is required")]
        [RegularExpression("^(Available|Maintenance|Unavailable)$", ErrorMessage = "Trạng thái xe không hợp lệ")]
        public string Status { get; set; } = "Available";

        [Required(ErrorMessage = "ImageUrl is required")]
        public string ImageUrl { get; set; } = string.Empty;
        public List<string> ImageUrls { get; set; } = new();

        public string Characteristics { get; set; } = string.Empty; //Đặc trưng

        public string Description { get; set; } = string.Empty; //Miêu tả

        public string Amenities { get; set; } = string.Empty; //Tiện nghi

        public string Policies { get; set; } = string.Empty; //Chính sách

        public string RentalLocation { get; set; } = string.Empty; //Vị trí
    }
}
