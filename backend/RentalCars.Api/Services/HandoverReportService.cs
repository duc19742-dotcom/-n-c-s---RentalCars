using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class HandoverReportService : IHandoverReportService
    {
        private readonly IHandoverReportRepository _handoverReportRepository;
        private readonly IBookingRepository _bookingRepository;

        public HandoverReportService(
            IHandoverReportRepository handoverReportRepository,
            IBookingRepository bookingRepository)
        {
            _handoverReportRepository = handoverReportRepository;
            _bookingRepository = bookingRepository;
        }

        public async Task<(bool Success, string Message, HandoverReportDto? Report)> CreateAsync(CreateHandoverReportDto dto)
        {
            var booking = await _bookingRepository.GetByIdAsync(dto.BookingId);

            if (booking == null)
            {
                return (false, "Không tìm thấy booking", null);
            }

            if (booking.Status != "Confirmed" || booking.Payment?.Status != "Paid" || booking.Contract == null)
            {
                return (false, "Chỉ bàn giao khi booking đã xác nhận, thanh toán đủ và có hợp đồng", null);
            }

            if (!string.IsNullOrEmpty(booking.QuoteSnapshot))
                return (false, "Dùng quy trình giao nhận có xác nhận của khách trong trang chi tiết chuyến", null);
            var existingReport = await _handoverReportRepository.GetByBookingIdAsync(dto.BookingId);

            if (existingReport != null)
            {
                return (false, "Booking này đã có biên bản bàn giao", null);
            }

            var report = new HandoverReport
            {
                BookingId = dto.BookingId,
                FuelLevel = dto.FuelLevel,
                CarCondition = dto.CarCondition,
                Note = dto.Note,
                CreatedAt = DateTime.UtcNow
            };

            var createdReport = await _handoverReportRepository.AddAsync(report);
            var fullReport = await _handoverReportRepository.GetByIdAsync(createdReport.Id);

            if (fullReport == null)
            {
                return (false, "Không thể tải lại biên bản sau khi tạo", null);
            }

            return (true, "Tạo biên bản bàn giao thành công", MapToDto(fullReport));
        }

        public async Task<List<HandoverReportDto>> GetAllAsync()
        {
            var reports = await _handoverReportRepository.GetAllAsync();
            return reports.Select(MapToDto).ToList();
        }

        public async Task<HandoverReportDto?> GetByIdAsync(int id)
        {
            var report = await _handoverReportRepository.GetByIdAsync(id);
            return report == null ? null : MapToDto(report);
        }

        private static HandoverReportDto MapToDto(HandoverReport report)
        {
            return new HandoverReportDto
            {
                Id = report.Id,
                BookingId = report.BookingId,
                FuelLevel = report.FuelLevel,
                CarCondition = report.CarCondition,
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
