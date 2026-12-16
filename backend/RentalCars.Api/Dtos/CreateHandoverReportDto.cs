//Dto tạo biên bản

using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateHandoverReportDto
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
        public string Note { get; set; } = string.Empty;
    }
}
