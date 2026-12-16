using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateReturnReportDto
    {
        [Required]
        [Range(1, int.MaxValue)]
        public int BookingId
        {
            get; set;
        }

        [Required]
        public string FuelLevel { get; set; } = string.Empty;

        [Required]
        public string CarCondition { get; set; } = string.Empty;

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

        public string Note { get; set; } = string.Empty;
    }
}
