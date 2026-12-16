using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class RegisterHostDto
    {
        [Required, StringLength(150)] public string DisplayName { get; set; } = "";
        [Required, Phone, StringLength(25)] public string PhoneNumber { get; set; } = "";
        [Required, StringLength(100)] public string BankName { get; set; } = "";
        [Required, RegularExpression(@"^[0-9]{6,30}$")] public string BankAccount { get; set; } = "";
        [Required, StringLength(150)] public string BankAccountHolder { get; set; } = "";
        [Required, StringLength(500)] public string IdentityDocumentUrl { get; set; } = "";
        public bool AcceptTerms
        {
            get; set;
        }
    }
}
