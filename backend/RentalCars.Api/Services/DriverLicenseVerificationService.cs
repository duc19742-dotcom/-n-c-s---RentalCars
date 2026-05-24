using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class DriverLicenseVerificationService : IDriverLicenseVerificationService
    {
        private readonly IDriverLicenseVerificationRepository _verificationRepository;
        private readonly IUserRepository _userRepository;

        public DriverLicenseVerificationService(
            IDriverLicenseVerificationRepository verificationRepository,
            IUserRepository userRepository)
        {
            _verificationRepository = verificationRepository;
            _userRepository = userRepository;
        }

        public async Task<(bool Success, string Message, DriverLicenseVerificationDto? Verification)> SubmitAsync(int userId, SubmitDriverLicenseDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId);

            if (user == null)
            {
                return (false, "Khong tim thay nguoi dung", null);
            }

            var existingVerification = await _verificationRepository.GetByUserIdAsync(userId);

            if (existingVerification == null)
            {
                existingVerification = new DriverLicenseVerification
                {
                    UserId = userId,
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

            user.IsDriverLicenseVerified = false;
            user.DriverLicenseStatus = "Pending";
            await _userRepository.UpdateAsync(user);

            var verification = await _verificationRepository.GetByUserIdAsync(userId);

            return (true, "Gui xac thuc GPLX thanh cong", verification == null ? null : MapToDto(verification));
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

        public async Task<(bool Success, string Message)> ApproveAsync(int id, int reviewerUserId)
        {
            var verification = await _verificationRepository.GetByIdAsync(id);

            if (verification == null)
            {
                return (false, "Khong tim thay ho so GPLX");
            }

            var user = await _userRepository.GetByIdAsync(verification.UserId);

            if (user == null)
            {
                return (false, "Khong tim thay nguoi dung");
            }

            verification.Status = "Approved";
            verification.ReviewedAt = DateTime.UtcNow;
            verification.ReviewedByUserId = reviewerUserId;
            verification.RejectionReason = string.Empty;

            user.IsDriverLicenseVerified = true;
            user.DriverLicenseStatus = "Approved";

            await _verificationRepository.UpdateAsync(verification);
            await _userRepository.UpdateAsync(user);

            return (true, "Duyet GPLX thanh cong");
        }

        public async Task<(bool Success, string Message)> RejectAsync(int id, int reviewerUserId, string reason)
        {
            var verification = await _verificationRepository.GetByIdAsync(id);

            if (verification == null)
            {
                return (false, "Khong tim thay ho so GPLX");
            }

            var user = await _userRepository.GetByIdAsync(verification.UserId);

            if (user == null)
            {
                return (false, "Khong tim thay nguoi dung");
            }

            verification.Status = "Rejected";
            verification.ReviewedAt = DateTime.UtcNow;
            verification.ReviewedByUserId = reviewerUserId;
            verification.RejectionReason = reason ?? string.Empty;

            user.IsDriverLicenseVerified = false;
            user.DriverLicenseStatus = "Rejected";

            await _verificationRepository.UpdateAsync(verification);
            await _userRepository.UpdateAsync(user);

            return (true, "Tu choi GPLX thanh cong");
        }

        private static DriverLicenseVerificationDto MapToDto(DriverLicenseVerification verification)
        {
            return new DriverLicenseVerificationDto
            {
                Id = verification.Id,
                UserId = verification.UserId,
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