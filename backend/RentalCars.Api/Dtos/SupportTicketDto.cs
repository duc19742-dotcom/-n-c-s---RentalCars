using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class SupportTicketDto
    {
        public int? BookingId
        {
            get; set;
        }
        [Required, StringLength(150)] public string Subject { get; set; } = "";
        [Required, StringLength(5000)] public string Message { get; set; } = "";
        [RegularExpression("^(Support|Dispute|Privacy)$")] public string Category { get; set; } = "Support";
    }
}
