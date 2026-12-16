using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class CalendarBlockDto
    {
        public DateTime StartDate
        {
            get; set;
        }
        public DateTime EndDate
        {
            get; set;
        }
        [Required, StringLength(500)] public string Reason { get; set; } = "";
    }
}
