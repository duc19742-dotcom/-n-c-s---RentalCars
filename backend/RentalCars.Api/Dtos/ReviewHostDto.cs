using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class ReviewHostDto
    {
        public string RowVersion { get; set; } = "";
        public bool Approve
        {
            get; set;
        }
        [StringLength(1000)] public string Note { get; set; } = "";
    }
}
