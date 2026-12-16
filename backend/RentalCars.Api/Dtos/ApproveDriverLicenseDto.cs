using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class ApproveDriverLicenseDto
    {
        // Nhân viên phải đối chiếu loại/hạng GPLX thật; đây không phải bộ máy diễn giải pháp luật.
        [Range(2, 9)]
        public int ApprovedMaxSeats
        {
            get; set;
        }
    }
}
