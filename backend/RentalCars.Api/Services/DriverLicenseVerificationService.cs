using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class DriverLicenseVerificationService : IDriverLicenseVerificationService
    {
        private readonly IDriverLicenseVerificationRepository _verificationRepository;
        private readonly IUserRepository _userRepository;
        private readonly IWebHostEnvironment _environment;
        private readonly IFraudDetectionService _fraud;
        private readonly INotifier _notifier;

        public DriverLicenseVerificationService(
            IDriverLicenseVerificationRepository verificationRepository,
            IUserRepository userRepository, IWebHostEnvironment environment, IFraudDetectionService fraud, INotifier notifier)
        {
            _notifier = notifier;
            _verificationRepository = verificationRepository;
            _userRepository = userRepository;
            _environment = environment;
            _fraud = fraud;
        }

        public async Task ReopenAsync(int userId)
        {
            var verification = await _verificationRepository.GetByUserIdAsync(userId);
            var user = await _userRepository.GetByIdAsync(userId);
            if (verification == null || user == null || verification.Status != "Approved")
                throw new BusinessRuleException("Chỉ mở lại hồ sơ đã duyệt");
            verification.Status = "Rejected";
            verification.RejectionReason = "Khách yêu cầu cập nhật giấy phép";
            verification.ApprovedMaxSeats = null;
            user.IsDriverLicenseVerified = false;
            user.DriverLicenseStatus = "Rejected";
            await _verificationRepository.UpdateAsync(verification);
        }
        public async Task<(bool Success, string Message, DriverLicenseVerificationDto? Verification)> SubmitAsync(int userId, SubmitDriverLicenseDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId);

            if (user == null)
            {
                return (false, "Không tìm thấy tài khoản", null);
            }

            var existingVerification = await _verificationRepository.GetByUserIdAsync(userId);

            if (existingVerification?.Status == "Pending" || existingVerification?.Status == "Approved")
                return (false, "Hồ sơ đang chờ duyệt hoặc đã được duyệt", null);
            if (dto.DateOfBirth.Date > DateTime.UtcNow.AddHours(7).Date.AddYears(-18) || dto.DateOfBirth.Year < 1900)
                return (false, "Ngày sinh không hợp lệ hoặc chưa đủ 18 tuổi", null);
            foreach (var url in new[] { dto.FrontImageUrl, dto.BackImageUrl })
            {
                var prefix = $"/api/uploads/license/{userId}/";
                var fileName = url.StartsWith(prefix, StringComparison.Ordinal) ? url[prefix.Length..] : "";
                if (string.IsNullOrEmpty(fileName) || Path.GetFileName(fileName) != fileName ||
                    !File.Exists(Path.Combine(_environment.ContentRootPath, "App_Data", "licenses", userId.ToString(), fileName)))
                    return (false, "Vui lòng tải ảnh GPLX của chính bạn lên hệ thống", null);
            }
            if (dto.ExpiresOn.Date < RentalClock.VietnamNow.Date)
                return (false, "GPLX đã hết hạn hoặc chưa khai báo hạn sử dụng", null);
            user.IsDriverLicenseVerified = false;
            user.DriverLicenseStatus = "Pending";
            _notifier.ToStaff($"{user.FullName} vừa gửi giấy phép lái xe, chờ duyệt.", null, "./admin-driver-license.html");
            if (existingVerification == null)
            {
                existingVerification = new DriverLicenseVerification
                {
                    UserId = userId,
                    LicenseClass = dto.LicenseClass,
                    ExpiresOn = dto.ExpiresOn.Date,
                    LicenseNumber = dto.LicenseNumber,
                    FullName = dto.FullName,
                    DateOfBirth = dto.DateOfBirth,
                    FrontImageUrl = dto.FrontImageUrl,
                    BackImageUrl = dto.BackImageUrl,
                    Status = "Pending",
                    SubmittedAt = DateTime.UtcNow,
                    RejectionReason = string.Empty
                };

                await _verificationRepository.AddAsync(existingVerification);
            }
            else
            {
                existingVerification.LicenseClass = dto.LicenseClass;
                existingVerification.ExpiresOn = dto.ExpiresOn.Date;
                existingVerification.ApprovedMaxSeats = null;
                existingVerification.LicenseNumber = dto.LicenseNumber;
                existingVerification.FullName = dto.FullName;
                existingVerification.DateOfBirth = dto.DateOfBirth;
                existingVerification.FrontImageUrl = dto.FrontImageUrl;
                existingVerification.BackImageUrl = dto.BackImageUrl;
                existingVerification.Status = "Pending";
                existingVerification.SubmittedAt = DateTime.UtcNow;
                existingVerification.ReviewedAt = null;
                existingVerification.ReviewedByUserId = null;
                existingVerification.RejectionReason = string.Empty;

                await _verificationRepository.UpdateAsync(existingVerification);
            }

            // Đối chiếu ảnh và số GPLX với các tài khoản khác; chỉ tạo cảnh báo cho nhân viên.
            await _fraud.OnDriverLicenseSubmittedAsync(userId, dto.LicenseNumber, dto.FrontImageUrl, dto.BackImageUrl);

            var verification = await _verificationRepository.GetByUserIdAsync(userId);

            return (true, "Đã gửi giấy phép lái xe. Nhân viên thường duyệt trong ngày; bạn vẫn đặt xe được trong lúc chờ.", verification == null ? null : MapToDto(verification));
        }

        public async Task<DriverLicenseVerificationDto?> GetMyVerificationAsync(int userId)
        {
            var verification = await _verificationRepository.GetByUserIdAsync(userId);

            if (verification == null)
            {
                return new DriverLicenseVerificationDto
                {
                    UserId = userId,
                    Status = "NotSubmitted"
                };
            }

            return MapToDto(verification);
        }

        public async Task<List<DriverLicenseVerificationDto>> GetPendingAsync()
        {
            var verifications = await _verificationRepository.GetPendingAsync();
            return verifications.Select(MapToDto).ToList();
        }

        public async Task<(bool Success, string Message)> ApproveAsync(int id, int reviewerUserId, int approvedMaxSeats)
        {
            var verification = await _verificationRepository.GetByIdAsync(id);

            if (verification == null)
            {
                return (false, "Không tìm thấy hồ sơ GPLX");
            }

            var user = await _userRepository.GetByIdAsync(verification.UserId);

            if (user == null)
            {
                return (false, "Không tìm thấy tài khoản");
            }

            if (verification.Status != "Pending")
                return (false, "Chỉ được duyệt hồ sơ đang chờ xử lý");
            if (approvedMaxSeats < 2 || approvedMaxSeats > 9 || verification.ExpiresOn == null || verification.ExpiresOn < RentalClock.VietnamNow.Date)
                return (false, "Cần GPLX còn hạn và số chỗ đã được đối chiếu");
            verification.ApprovedMaxSeats = approvedMaxSeats;
            verification.Status = "Approved";
            verification.ReviewedAt = DateTime.UtcNow;
            verification.ReviewedByUserId = reviewerUserId;
            verification.RejectionReason = string.Empty;

            user.IsDriverLicenseVerified = true;
            user.DriverLicenseStatus = "Approved";
            _notifier.ToUser(user.Id, $"Giấy phép lái xe của bạn đã được duyệt, thuê được xe đến {approvedMaxSeats} chỗ.", null, "./account.html#gplx");

            await _verificationRepository.UpdateAsync(verification);

            return (true, "Đã duyệt giấy phép lái xe");
        }

        public async Task<(bool Success, string Message)> RejectAsync(int id, int reviewerUserId, string reason)
        {
            var verification = await _verificationRepository.GetByIdAsync(id);

            if (verification == null)
            {
                return (false, "Không tìm thấy hồ sơ GPLX");
            }

            var user = await _userRepository.GetByIdAsync(verification.UserId);

            if (user == null)
            {
                return (false, "Không tìm thấy tài khoản");
            }

            if (verification.Status != "Pending")
                return (false, "Chỉ được duyệt hồ sơ đang chờ xử lý");
            verification.Status = "Rejected";
            verification.ReviewedAt = DateTime.UtcNow;
            verification.ReviewedByUserId = reviewerUserId;
            verification.RejectionReason = reason ?? string.Empty;

            user.IsDriverLicenseVerified = false;
            user.DriverLicenseStatus = "Rejected";
            _notifier.ToUser(user.Id, $"Giấy phép lái xe chưa được duyệt: {reason}. Vui lòng gửi lại ảnh.", null, "./account.html#gplx");

            await _verificationRepository.UpdateAsync(verification);

            return (true, "Đã từ chối hồ sơ giấy phép lái xe");
        }

        private static DriverLicenseVerificationDto MapToDto(DriverLicenseVerification verification)
        {
            return new DriverLicenseVerificationDto
            {
                Id = verification.Id,
                UserId = verification.UserId,
                LicenseClass = verification.LicenseClass,
                ExpiresOn = verification.ExpiresOn,
                ApprovedMaxSeats = verification.ApprovedMaxSeats,
                LicenseNumber = verification.LicenseNumber,
                FullName = verification.FullName,
                DateOfBirth = verification.DateOfBirth,
                FrontImageUrl = verification.FrontImageUrl,
                BackImageUrl = verification.BackImageUrl,
                Status = verification.Status,
                SubmittedAt = verification.SubmittedAt,
                ReviewedAt = verification.ReviewedAt,
                RejectionReason = verification.RejectionReason,
                UserEmail = verification.User?.Email ?? string.Empty
            };
        }
    }
}
