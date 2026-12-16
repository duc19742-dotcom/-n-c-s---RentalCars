using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class StartTrackingDto
    {
        // Người dùng phải chủ động đồng ý chia sẻ vị trí của điện thoại trong thời gian chuyến.
        public bool Consent
        {
            get; set;
        }
        [StringLength(80)] public string DeviceLabel { get; set; } = "";
    }
}
