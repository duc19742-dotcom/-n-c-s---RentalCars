namespace RentalCars.Api.Models
{
    public class TrackingAlert
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public int? SessionId
        {
            get; set;
        }
        public int CarId
        {
            get; set;
        }
        // OutOfZone, BackInZone, ConnectionLost, Reconnected, SharingStopped
        public string Kind { get; set; } = "";
        public string Message { get; set; } = "";
        public double? Latitude
        {
            get; set;
        }
        public double? Longitude
        {
            get; set;
        }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public int? AcknowledgedByUserId
        {
            get; set;
        }
        public DateTime? AcknowledgedAt
        {
            get; set;
        }
    }
}
