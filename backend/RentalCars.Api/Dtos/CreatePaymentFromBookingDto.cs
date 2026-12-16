using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreatePaymentFromBookingDto
    {
        [Required]
        [Range(1, int.MaxValue)]
        public int BookingId
        {
            get; set;
        }
    }
}
