using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class PromotionDto
    {
        [Required, RegularExpression("^[A-Z0-9]{4,24}$")] public string Code { get; set; } = "";
        [Range(typeof(decimal), "1", "50")]
        public decimal Percent
        {
            get; set;
        }
        [Range(typeof(decimal), "1", "100000000")]
        public decimal MaximumDiscount
        {
            get; set;
        }
        [Range(1, 10000)]
        public int MaxUses
        {
            get; set;
        }
        public DateTime ExpiresAt
        {
            get; set;
        }
    }
}
