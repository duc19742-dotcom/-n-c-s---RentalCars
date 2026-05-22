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
                return (false, "Email already exists", null);
            }

            var user = new User
            {
                FullName = registerDto.FullName,
                Email = registerDto.Email,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(registerDto.Password),
                Role = "User"
            };

            var createdUser = await _userRepository.AddAsync(user);
            return (true, "Register successful", createdUser);
        }

        public async Task<(bool Success, string Message, User? User, string? Token)> LoginAsync(LoginDto loginDto)
        {
            var user = await _userRepository.GetByEmailAsync(loginDto.Email);
            if (user == null)
            {
                return (false, "Invalid email or password", null, null);
            }

            var isPasswordValid = BCrypt.Net.BCrypt.Verify(loginDto.Password, user.PasswordHash);
            if (!isPasswordValid)
            {
                return (false, "Invalid email or password", null, null);
            }

            var token = _tokenService.CreateToken(user);

            return (true, "Login successful", user, token);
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

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(changePasswordDto.NewPassword);

            await _userRepository.UpdateAsync(user); //luu vao database

            return (true, "Đổi mật khẩu thành công");
            }

        public async Task<(bool Success, string Message)> SendForgotPasswordOtpAsync(SendForgotPasswordOtpDto dto)
        {
            var user = await _userRepository.GetByEmailAsync(dto.Email);

            if (user == null)
            {
                return (false, "Không tìm thấy người dùng với email này");
            }

            var otpCode = new Random().Next(100000, 999999).ToString();

            var otp = new PasswordResetOtp
            {
                Email = dto.Email,
                OtpCode = otpCode,
                ExpireAt = DateTime.UtcNow.AddMinutes(5),
                IsUsed = false
            };
            
            await _passwordResetOtpRepository.AddAsync(otp);
            await _emailService.SendOtpEmailAsync(dto.Email, otpCode);

            return (true, "Mã OTP đã được gửi đến email của bạn");
        }

        public async Task<(bool Success, string Message)> ResetPasswordWithOtpAsync(ResetPasswordWithOtpDto dto)
        {
            var user = await _userRepository.GetByEmailAsync(dto.Email);

            if (user == null)
            {
                return (false, "Không tìm thấy người dùng với email này");
            }

            if (dto.NewPassword != dto.ConfirmPassword)
            {
                return (false, "Mật khẩu mới và mật khẩu xác nhận không khớp");
            }

            var otp = await _passwordResetOtpRepository.GetLatestValidOtpAsync(dto.Email, dto.OtpCode);

            if (otp == null)
            {
                return (false, "Mã OTP không hợp lệ hoặc đã hết hạn");
            }

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);

            await _userRepository.UpdateAsync(user);
            await _passwordResetOtpRepository.MarkAsUsedAsync(otp);

            return (true, "Đổi mật khẩu thành công");
        }
        }
    }
