using System.Text.Json.Serialization;
namespace RentalCars.Api.Models
{
    public class HandoverReport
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
        // Ảnh khách tự chụp khi xác nhận, làm bằng chứng đối chiếu.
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
        public string Note { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        [JsonIgnore]
        public Booking Booking { get; set; } = null!;
    }
}
