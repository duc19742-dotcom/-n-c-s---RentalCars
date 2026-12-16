namespace RentalCars.Api.Models
{
    // Vùng theo dõi hình tròn của xe do chủ xe/quản trị đặt. Ra khỏi vùng sẽ tạo cảnh báo.
    public class CarGeofence
    {
        public int Id
        {
            get; set;
        }
        public int CarId
        {
            get; set;
        }
        public double CenterLatitude
        {
            get; set;
        }
        public double CenterLongitude
        {
            get; set;
        }
        public double RadiusMeters
        {
            get; set;
        }
        public bool IsEnabled { get; set; } = true;
        public int? UpdatedByUserId
        {
            get; set;
        }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
