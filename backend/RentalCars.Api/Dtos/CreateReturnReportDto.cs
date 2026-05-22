using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateReturnReportDto
    {
        [Required]
        public int BookingId { get; set; }

        [Required]
        public string FuelLevel { get; set; } = string.Empty;

        [Required]
        public string CarCondition { get; set; } = string.Empty;

        public decimal LateFee { get; set; }

        public decimal DamageFee { get; set; }

        public string Note { get; set; } = string.Empty;
    }
}