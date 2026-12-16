namespace RentalCars.Api.Models
{
    public class TrackingPoint
    {
        public long Id
        {
            get; set;
        }
        public int SessionId
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public double Latitude
        {
            get; set;
        }
        public double Longitude
        {
            get; set;
        }
        public double? AccuracyMeters
        {
            get; set;
        }
        public double? SpeedKmh
        {
            get; set;
        }
        public double? Heading
        {
            get; set;
        }
        // Thời điểm điện thoại đo (UTC); ReceivedAt là lúc server nhận.
        public DateTime RecordedAt
        {
            get; set;
        }
        public DateTime ReceivedAt { get; set; } = DateTime.UtcNow;
    }
}
