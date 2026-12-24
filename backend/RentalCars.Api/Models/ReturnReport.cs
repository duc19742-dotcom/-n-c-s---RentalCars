using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    public class ReturnReport
    {
        public int Id
        {
            get; set;
        }
        public int BookingId
        {
            get; set;
        }
        public int Odometer
        {
            get; set;
        }
        public int FuelPercent
        {
            get; set;
        }
        public int SubmittedByUserId
        {
            get; set;
        }
        public string PhotoUrlsJson { get; set; } = "[]";
        public string CustomerPhotoUrlsJson { get; set; } = "[]";
        public bool AutoConfirmed
        {
            get; set;
        }
        public string Accessories { get; set; } = "";
        public DateTime? CustomerConfirmedAt
        {
            get; set;
        }
        public DateTime ActualAt { get; set; } = DateTime.UtcNow;
        public string FuelLevel { get; set; } = string.Empty;
        public string CarCondition { get; set; } = string.Empty;
        public int ExtraKilometers
        {
            get; set;
        }
        public decimal ExtraKmFee
        {
            get; set;
        }
        // Số phút trả trễ so với giờ hẹn, tính tại thời điểm lập biên bản.
        public int LateMinutes
        {
            get; set;
        }
        public decimal LateFee
        {
            get; set;
        }
        public decimal DamageFee
        {
            get; set;
        }
        public string Note { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [JsonIgnore]
        public Booking Booking { get; set; } = null!;
    }
}
