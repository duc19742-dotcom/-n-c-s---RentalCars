namespace RentalCars.Api.Models
{
    public class PlatformAudit
    {
        public int Id
        {
            get; set;
        }
        public int? ActorUserId
        {
            get; set;
        }
        public string EntityType { get; set; } = "";
        public int EntityId
        {
            get; set;
        }
        public string Action { get; set; } = "";
        public string Details { get; set; } = "";
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
