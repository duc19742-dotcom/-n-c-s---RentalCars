using System.ComponentModel.DataAnnotations;
namespace RentalCars.Api.Dtos
{
    public class BookingMessageDto
    {
        [Required(ErrorMessage = "Hãy nhập nội dung tin nhắn"), StringLength(1000, ErrorMessage = "Tin nhắn tối đa 1000 ký tự")] public string Body { get; set; } = "";
    }
}
