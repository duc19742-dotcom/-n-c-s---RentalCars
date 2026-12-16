using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class TrackingPointBatchDto
    {
        // Điện thoại gom điểm khi mất sóng rồi gửi bù theo lô.
        [Required, MinLength(1), MaxLength(500)] public List<TrackingPointDto> Points { get; set; } = [];
    }
}
