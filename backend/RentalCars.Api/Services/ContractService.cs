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

        public ContractService(IContractRepository contractRepository)
        {
            _contractRepository = contractRepository;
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
