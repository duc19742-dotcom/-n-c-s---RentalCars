using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class InspectionDto
    {
        [Range(0, 10000000)]
        public int Odometer
        {
            get; set;
        }
        [Range(0, 100)]
        public int FuelPercent
        {
            get; set;
        }
        [Required, StringLength(3000)] public string Condition { get; set; } = "";
        [StringLength(2000)] public string Accessories { get; set; } = "";
        [MinLength(1), MaxLength(12)] public List<string> PhotoUrls { get; set; } = [];
        [Range(typeof(decimal), "0", "1000000000")]
        public decimal LateFee
        {
            get; set;
        }
        [Range(typeof(decimal), "0", "1000000000")]
        public decimal DamageFee
        {
            get; set;
        }
        [StringLength(2000)] public string Note { get; set; } = "";
        // Giao xe: chủ xe thu trực tiếp phần tiền thuê còn lại; đã nhận cọc / tài sản thế chấp.
        public bool CollectedRemainder
        {
            get; set;
        }
        public bool SecurityCollected
        {
            get; set;
        }
        [StringLength(500)] public string SecurityNote { get; set; } = "";
        // Trả xe: phụ phí đã thu trực tiếp (trừ vào cọc); đã trả lại cọc / tài sản thế chấp.
        public bool ExtraCollected
        {
            get; set;
        }
        public bool SecurityReturned
        {
            get; set;
        }
    }
}
