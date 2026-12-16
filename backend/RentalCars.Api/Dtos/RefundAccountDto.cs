using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class RefundAccountDto
    {
        [Required, StringLength(100)] public string BankName { get; set; } = "";
        [Required, RegularExpression(@"^[0-9]{6,30}$")] public string Account { get; set; } = "";
        [Required, StringLength(150)] public string Holder { get; set; } = "";
    }
}
