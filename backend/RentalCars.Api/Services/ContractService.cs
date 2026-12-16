using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class ContractService : IContractService
    {
        public static readonly string DefaultTerms = """
                1. Khách hàng sử dụng xe đúng mục đích và tuân thủ quy định pháp luật.
                2. Khách hàng phải có giấy phép lái xe hợp lệ đã được xác minh.
                3. Khách hàng không được cho thuê lại, cầm cố hoặc sử dụng xe vào mục đích trái pháp luật.
                4. Khách hàng có trách nhiệm bảo quản xe trong thời gian thuê.
                5. Khách hàng chịu trách nhiệm đối với vi phạm giao thông và hư hỏng phát sinh trong thời gian thuê.
                6. Việc giao xe và trả xe được xác nhận bằng biên bản riêng.
                """;

        private readonly IContractRepository _contractRepository;
        private readonly IBookingRepository _bookingRepository;

        public ContractService(IContractRepository contractRepository, IBookingRepository bookingRepository)
        {
            _contractRepository = contractRepository;
            _bookingRepository = bookingRepository;
        }

        public async Task<(bool Success, string Message, ContractDto? Contract)> CreateContractAsync(CreateContractDto dto)
        {
            var booking = await _bookingRepository.GetByIdAsync(dto.BookingId);

            if (booking == null)
            {
                return (false, "Không tìm thấy booking", null);
            }

            if (booking.Payment?.Status != "Paid" || booking.Status != "Confirmed")
                return (false, "Chỉ tạo hợp đồng cho booking đã thanh toán và xác nhận", null);
            var existingContract = await _contractRepository.GetByBookingIdAsync(dto.BookingId);

            if (existingContract != null)
            {
                return (false, "Booking này đã có hợp đồng", null);
            }

            var contract = new Contract
            {
                BookingId = dto.BookingId,
                ContractNumber = $"HD-{DateTime.UtcNow:yyyyMMddHHmmss}-{dto.BookingId}",
                CreatedAt = DateTime.UtcNow,
                Terms = dto.Terms,
                Status = "Active"
            };

            var createdContract = await _contractRepository.AddAsync(contract);
            var fullContract = await _contractRepository.GetByIdAsync(createdContract.Id);

            if (fullContract == null)
            {
                return (false, "Không thể tải lại hợp đồng sau khi tạo", null);
            }

            return (true, "Tạo hợp đồng thành công", MapToDto(fullContract));
        }

        public async Task<List<ContractDto>> GetAllContractsAsync()
        {
            var contracts = await _contractRepository.GetAllAsync();
            return contracts.Select(MapToDto).ToList();
        }

        public async Task<ContractDto?> GetContractByIdAsync(int id)
        {
            var contract = await _contractRepository.GetByIdAsync(id);
            return contract == null ? null : MapToDto(contract);
        }

        public async Task<Contract?> GetOrCreateContractForPaidBookingAsync(int bookingId)
        {
            var booking = await _bookingRepository.GetByIdAsync(bookingId);

            if (booking == null || booking.Payment?.Status != "Paid" || booking.Status != "Confirmed")
            {
                return null;
            }

            var existingContract = await _contractRepository.GetByBookingIdAsync(bookingId);

            if (existingContract != null)
            {
                return existingContract;
            }

            var contract = new Contract
            {
                BookingId = bookingId,
                ContractNumber = $"HD-RC-{DateTime.UtcNow:yyyyMMdd}-{bookingId}",
                CreatedAt = DateTime.UtcNow,
                Terms = DefaultTerms,
                Status = "Active"
            };

            return await _contractRepository.AddAsync(contract);
        }

        private static ContractDto MapToDto(Contract contract)
        {
            return new ContractDto
            {
                Id = contract.Id,
                BookingId = contract.BookingId,
                ContractNumber = contract.ContractNumber,
                CreatedAt = contract.CreatedAt,
                Terms = contract.Terms,
                Status = contract.Status,
                CustomerName = contract.Booking?.User?.FullName ?? "Chưa có khách hàng",
                CarName = contract.Booking?.Car == null
                    ? "Chưa có xe"
                    : $"{contract.Booking.Car.Brand} {contract.Booking.Car.Model}"
            };
        }
    }
}
