using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateContractDto
    {
        [Required]
        [Range(1, int.MaxValue)]
        public int BookingId
        {
            get; set;
        }

        [Required]
        public string Terms { get; set; } = string.Empty;
    }
}
