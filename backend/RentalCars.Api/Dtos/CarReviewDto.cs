using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class CarReviewDto
    {
        [Range(1, 5)]
        public int Rating
        {
            get; set;
        }
        [Required, StringLength(2000)] public string Comment { get; set; } = "";
    }
}
