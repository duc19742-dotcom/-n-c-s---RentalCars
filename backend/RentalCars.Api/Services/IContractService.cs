using RentalCars.Api.Dtos;
using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public interface IContractService
    {
        Task<(bool Success, string Message, ContractDto? Contract)> CreateContractAsync(CreateContractDto dto);
        Task<List<ContractDto>> GetAllContractsAsync();
        Task<ContractDto?> GetContractByIdAsync(int id);
        Task<Contract?> GetOrCreateContractForPaidBookingAsync(int bookingId);
    }
}
