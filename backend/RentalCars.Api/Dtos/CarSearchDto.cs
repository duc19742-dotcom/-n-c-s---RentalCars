using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class CarSearchDto : IValidatableObject
    {
        [Range(1, int.MaxValue)]
        public int? OwnerUserId
        {
            get; set;
        }
        public string? Keyword
        {
            get; set;
        }
        public string? City
        {
            get; set;
        }
        public bool? InstantBook
        {
            get; set;
        }
        [Range(2, 45)]
        public int? Seats
        {
            get; set;
        }
        // Chỉ xe không cần đặt cọc; chỉ xe có giao tận nơi.
        public bool? NoDeposit
        {
            get; set;
        }
        public bool? Delivery
        {
            get; set;
        }
        public string? Brand
        {
            get; set;
        }
        // Đề xuất (mặc định), priceAsc, priceDesc, rating, trips, newest.
        public string? Sort
        {
            get; set;
        }
        public string? Transmission
        {
            get; set;
        }
        public string? FuelType
        {
            get; set;
        }
        [Range(typeof(decimal), "0", "1000000000")]
        public decimal? MinPrice
        {
            get; set;
        }
        [Range(typeof(decimal), "0", "1000000000")]
        public decimal? MaxPrice
        {
            get; set;
        }
        public DateTime? StartDate
        {
            get; set;
        }
        public DateTime? EndDate
        {
            get; set;
        }
        [Range(1, 10000)] public int Page { get; set; } = 1;
        [Range(1, 48)] public int PageSize { get; set; } = 12;
        public IEnumerable<ValidationResult> Validate(ValidationContext context)
        {
            if (StartDate.HasValue != EndDate.HasValue || EndDate <= StartDate)
                yield return new ValidationResult("Cần chọn cả thời gian nhận và trả hợp lệ");
            if (MinPrice > MaxPrice)
                yield return new ValidationResult("Khoảng giá không hợp lệ");
        }
    }
}
