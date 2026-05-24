using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class CreateBookingDto
    {
        [Range(1, int.MaxValue, ErrorMessage = "CarId phải lớn hơn 0")]
        public int CarId { get; set; }
        
        [Required(ErrorMessage = "Bắt buộc nhập ngày bắt đầu")]
        public DateTime StartDate { get; set; }

        [Required(ErrorMessage = "Bắt buộc nhập ngày kết thúc")]
        public DateTime EndDate { get; set; }
        public string PickupMethod { get; set; } = "AtLocation";
        public string? DeliveryAddress { get; set; }
    }
}