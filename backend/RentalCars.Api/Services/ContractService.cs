using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;

namespace RentalCars.Api.Services
{
    public class ContractService : IContractService
    {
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