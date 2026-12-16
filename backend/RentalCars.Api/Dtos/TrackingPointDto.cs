using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class TrackingPointDto
    {
        [Range(-90, 90)] public double Latitude
        {
            get; set;
        }
        [Range(-180, 180)] public double Longitude
        {
            get; set;
        }
        [Range(0, 100000)] public double? Accuracy
        {
            get; set;
        }
        // m/s theo chuẩn Geolocation API của trình duyệt.
        [Range(0, 200)] public double? Speed
        {
            get; set;
        }
        [Range(0, 360)] public double? Heading
        {
            get; set;
        }
        public DateTimeOffset RecordedAt
        {
            get; set;
        }
    }
}
