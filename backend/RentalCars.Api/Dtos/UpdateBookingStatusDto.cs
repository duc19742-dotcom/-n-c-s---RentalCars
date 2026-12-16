using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class UpdateBookingStatusDto
    {
        [Required(ErrorMessage = "Bắt buộc có trạng thái")]
        public string Status { get; set; } = string.Empty;
    }
}
