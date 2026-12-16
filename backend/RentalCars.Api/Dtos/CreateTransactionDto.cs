using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class CreateTransactionDto
    {
        [RegularExpression("^(Rental|SecurityDeposit|ExtraFee)$")] public string Kind { get; set; } = "Rental";
        [Range(typeof(decimal), "1", "1000000000")]
        public decimal Amount
        {
            get; set;
        }
    }
}
