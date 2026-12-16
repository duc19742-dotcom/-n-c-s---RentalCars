using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class StopTrackingDto
    {
        [StringLength(300)] public string Reason { get; set; } = "";
    }
}
