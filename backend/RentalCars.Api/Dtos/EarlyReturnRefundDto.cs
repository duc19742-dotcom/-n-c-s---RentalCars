using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class EarlyReturnRefundDto
    {
        [Range(typeof(decimal), "1", "1000000000")]
        public decimal Amount
        {
            get; set;
        }
        [Required, StringLength(1000)] public string Reason { get; set; } = "";
    }
}
