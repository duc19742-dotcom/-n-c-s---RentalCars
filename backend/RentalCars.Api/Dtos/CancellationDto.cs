using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class CancellationDto
    {
        [Required, StringLength(1000)] public string Reason { get; set; } = "";
    }
}
