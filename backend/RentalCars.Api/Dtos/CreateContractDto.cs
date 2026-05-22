using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateContractDto
    {
        [Required]
        public int BookingId { get; set; }

        [Required]
        public string Terms { get; set; } = string.Empty;
    }
}