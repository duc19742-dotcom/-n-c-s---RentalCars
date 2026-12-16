using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class AssignCarOwnerDto
    {
        [Range(1, int.MaxValue)]
        public int OwnerUserId
        {
            get; set;
        }
    }
}
