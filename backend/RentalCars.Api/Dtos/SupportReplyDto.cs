using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class SupportReplyDto
    {
        [Required, StringLength(5000)] public string Reply { get; set; } = "";
        [RegularExpression("^(Open|Resolved)$")] public string Status { get; set; } = "Open";
    }
}
