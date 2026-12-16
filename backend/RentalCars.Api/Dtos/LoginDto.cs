using System.ComponentModel.DataAnnotations;

namespace RentalCars.Api.Dtos
{
    public class LoginDto
    {
        // Nhận email hoặc tên đăng nhập ngắn (vd. "admin"); cùng lưu ở cột Email.
        [Required(ErrorMessage = "Vui lòng nhập tên đăng nhập hoặc email")]
        [StringLength(254)]
        public string Email { get; set; } = string.Empty;

        [Required(ErrorMessage = "Vui lòng nhập mật khẩu")]
        public string Password { get; set; } = string.Empty;
    }
}
