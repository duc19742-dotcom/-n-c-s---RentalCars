using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreatePaymentFromBookingDto
    {
        [Required]
        public int BookingId { get; set; }
    }
}