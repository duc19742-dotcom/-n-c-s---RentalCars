using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateBookingDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "CarId phải lớn hơn 0")]
        public int CarId { get; set; }
        
        [Required(ErrorMessage = "StartDate is required")]
        public DateTime StartDate { get; set; }

        [Required(ErrorMessage = "EndDate is required")]
        public DateTime EndDate { get; set; }
    }
}