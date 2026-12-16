using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class TransactionReviewDto
    {
        [Range(typeof(decimal), "1", "1000000000")]
        public decimal? ActualAmount
        {
            get; set;
        }
        public bool Approve
        {
            get; set;
        }
        [StringLength(120)] public string BankReference { get; set; } = "";
        [StringLength(1000)] public string Note { get; set; } = "";
    }
}
