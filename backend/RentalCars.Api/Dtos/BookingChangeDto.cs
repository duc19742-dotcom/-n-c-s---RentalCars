using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class BookingChangeDto
    {
        public DateTime NewEndDate
        {
            get; set;
        }
        [Required, StringLength(1000)] public string Reason { get; set; } = "";
        public decimal? ExpectedAdditionalPrice
        {
            get; set;
        }
        public bool AcceptAdditionalPrice
        {
            get; set;
        }
    }
}
