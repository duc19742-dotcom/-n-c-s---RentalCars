using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class CarGeofenceDto
    {
        [Range(-90, 90)] public double CenterLatitude
        {
            get; set;
        }
        [Range(-180, 180)] public double CenterLongitude
        {
            get; set;
        }
        // 0,5 km đến 2.000 km (đủ cho chuyến liên tỉnh).
        [Range(0.5, 2000)] public double RadiusKm
        {
            get; set;
        }
        public bool IsEnabled { get; set; } = true;
    }
}
