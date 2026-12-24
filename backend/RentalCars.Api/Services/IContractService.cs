using RentalCars.Api.Dtos;

namespace RentalCars.Api.Services
{
    public interface IContractService
    {
        Task<List<ContractDto>> GetAllContractsAsync();
        Task<ContractDto?> GetContractByIdAsync(int id);
    }
}
