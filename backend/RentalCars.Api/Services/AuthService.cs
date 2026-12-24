using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class AuthService : IAuthService
    {
        private readonly IPasswordResetOtpRepository _passwordResetOtpRepository;
        private readonly IEmailService _emailService;
        private readonly IUserRepository _userRepository;
        private readonly ITokenService _tokenService;
        public AuthService(IUserRepository userRepository, ITokenService tokenService, IPasswordResetOtpRepository passwordResetOtpRepository,
    IEmailService emailService)
        {
            _userRepository = userRepository;
            _tokenService = tokenService;
            _passwordResetOtpRepository = passwordResetOtpRepository;
            _emailService = emailService;
        }

        public async Task<(bool Success, string Message, User? User)> RegisterAsync(RegisterDto registerDto)
        {
            var existingUser = await _userRepository.GetByEmailAsync(registerDto.Email);

            if (existingUser != null)
            {
                return (false, "Email này đã được đăng ký", null);
            }

            var user = new User
            {
                FullName = registerDto.FullName,
                Email = registerDto.Email.Trim().ToLowerInvariant(),
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(registerDto.Password),
                Role = "User"
            };

            var createdUser = await _userRepository.AddAsync(user);
            return (true, "Đăng ký thành công", createdUser);
        }

        public async Task<(bool Success, string Message, User? User, string? Token)> LoginAsync(LoginDto loginDto)
        {
            var user = await _userRepository.GetByEmailAsync(loginDto.Email);
            if (user == null)
            {
                return (false, "Email hoặc mật khẩu không đúng", null, null);
            }

            if (!user.IsActive)
                return (false, "Tài khoản hiện không được phép đăng nhập", null, null);
            var isPasswordValid = BCrypt.Net.BCrypt.Verify(loginDto.Password, user.PasswordHash);
            if (!isPasswordValid)
            {
                return (false, "Email hoặc mật khẩu không đúng", null, null);
            }

            var token = _tokenService.CreateToken(user);

            return (true, "Đăng nhập thành công", user, token);
        }

        // Cấp phiên mới cho người đang dùng web để không bị đăng xuất giữa chừng.
        public async Task<string?> RefreshAsync(int userId)
        {
            var user = await _userRepository.GetByIdAsync(userId);
            return user == null || !user.IsActive ? null : _tokenService.CreateToken(user);
        }

        public async Task<(bool Success, string Message)> ChangePasswordAsync(int userId, ChangePasswordDto changePasswordDto)
        {
            var user = await _userRepository.GetByIdAsync(userId);

            if (user == null)
            {
                return (false, "Không tìm thấy User");
            }

            var isCurrentPasswordValid = BCrypt.Net.BCrypt.Verify(changePasswordDto.CurrentPassword, user.PasswordHash); //check pass hien tai

            if (!isCurrentPasswordValid)
            {
                return (false, "Mật khẩu hiện tại không hợp lệ");
            }

            if (changePasswordDto.NewPassword != changePasswordDto.ConfirmPassword)
            {
                return (false, "Mật khẩu mới và mật khẩu xác nhận không khớp");
            }

            if (changePasswordDto.NewPassword == changePasswordDto.CurrentPassword)
            {
                return (false, "Mật khẩu mới không được trùng với mật khẩu hiện tại");
            }

            user.TokenVersion++;
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(changePasswordDto.NewPassword);

            await _userRepository.UpdateAsync(user); //luu vao database

            return (true, "Đổi mật khẩu thành công");
        }

        public async Task<(bool Success, string Message)> SendForgotPasswordOtpAsync(SendForgotPasswordOtpDto dto)
        {
            var user = await _userRepository.GetByEmailAsync(dto.Email);

            if (user == null)
            {
                return (false, "Không thể xử lý yêu cầu. Vui lòng kiểm tra email và thông tin xác thực");
            }

            var otpCode = System.Security.Cryptography.RandomNumberGenerator.GetInt32(100000, 1000000).ToString();

            var otp = new PasswordResetOtp
            {
                Email = dto.Email.Trim().ToLowerInvariant(),
                OtpCode = BCrypt.Net.BCrypt.HashPassword(otpCode),
                ExpireAt = DateTime.UtcNow.AddMinutes(5),
                IsUsed = false
            };

            if (!await _passwordResetOtpRepository.AddAsync(otp))
                return (false, "Vui lòng chờ ít nhất 60 giây trước khi gửi lại OTP");
            await _emailService.SendOtpEmailAsync(dto.Email, otpCode);

            return (true, "Mã OTP đã được gửi đến email của bạn");
        }

        public async Task<(bool Success, string Message)> ResetPasswordWithOtpAsync(ResetPasswordWithOtpDto dto)
        {
            var user = await _userRepository.GetByEmailAsync(dto.Email);

            if (user == null)
            {
                return (false, "Không thể xử lý yêu cầu. Vui lòng kiểm tra email và thông tin xác thực");
            }

            if (dto.NewPassword != dto.ConfirmPassword)
            {
                return (false, "Mật khẩu mới và mật khẩu xác nhận không khớp");
            }

            var reset = await _passwordResetOtpRepository.ResetPasswordAsync(
                dto.Email, dto.OtpCode, BCrypt.Net.BCrypt.HashPassword(dto.NewPassword));
            if (!reset)
                return (false, "Mã OTP không hợp lệ, hết hạn hoặc vượt quá số lần thử");

            return (true, "Đổi mật khẩu thành công");
        }
    }
}
