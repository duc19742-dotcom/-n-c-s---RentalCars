using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class ReturnReportService : IReturnReportService
    {
        private readonly IReturnReportRepository _returnReportRepository;
        private readonly IBookingRepository _bookingRepository;

        public ReturnReportService(
            IReturnReportRepository returnReportRepository,
            IBookingRepository bookingRepository)
        {
            _returnReportRepository = returnReportRepository;
            _bookingRepository = bookingRepository;
        }

        public async Task<(bool Success, string Message, ReturnReportDto? Report)> CreateAsync(CreateReturnReportDto dto)
        {
            if (dto.LateFee < 0 || dto.DamageFee < 0)
                return (false, "Phí phát sinh không được âm", null);
            var booking = await _bookingRepository.GetByIdAsync(dto.BookingId);

            if (booking == null)
            {
                return (false, "Không tìm thấy booking", null);
            }

            if (booking.Status != "InProgress" || booking.HandoverReport == null)
            {
                return (false, "Chỉ trả xe sau khi đã lập biên bản bàn giao", null);
            }

            if (!string.IsNullOrEmpty(booking.QuoteSnapshot))
                return (false, "Dùng quy trình giao nhận có xác nhận của khách trong trang chi tiết chuyến", null);
            var existingReport = await _returnReportRepository.GetByBookingIdAsync(dto.BookingId);

            if (existingReport != null)
            {
                return (false, "Booking này đã có biên bản trả xe", null);
            }

            var report = new ReturnReport
            {
                BookingId = dto.BookingId,
                FuelLevel = dto.FuelLevel,
                CarCondition = dto.CarCondition,
                LateFee = dto.LateFee,
                DamageFee = dto.DamageFee,
                Note = dto.Note,
                CreatedAt = DateTime.UtcNow
            };

            var createdReport = await _returnReportRepository.AddAsync(report);
            var fullReport = await _returnReportRepository.GetByIdAsync(createdReport.Id);

            if (fullReport == null)
            {
                return (false, "Không thể tải lại biên bản sau khi tạo", null);
            }

            return (true, "Tạo biên bản trả xe thành công", MapToDto(fullReport));
        }

        public async Task<List<ReturnReportDto>> GetAllAsync()
        {
            var reports = await _returnReportRepository.GetAllAsync();
            return reports.Select(MapToDto).ToList();
        }

        public async Task<ReturnReportDto?> GetByIdAsync(int id)
        {
            var report = await _returnReportRepository.GetByIdAsync(id);
            return report == null ? null : MapToDto(report);
        }

        private static ReturnReportDto MapToDto(ReturnReport report)
        {
            return new ReturnReportDto
            {
                Id = report.Id,
                BookingId = report.BookingId,
                FuelLevel = report.FuelLevel,
                CarCondition = report.CarCondition,
                LateFee = report.LateFee,
                DamageFee = report.DamageFee,
                Note = report.Note,
                CreatedAt = report.CreatedAt,
                CustomerName = report.Booking?.User?.FullName ?? "Chưa có khách hàng",
                CarName = report.Booking?.Car == null
                    ? "Chưa có xe"
                    : $"{report.Booking.Car.Brand} {report.Booking.Car.Model}"
            };
        }
    }
}
