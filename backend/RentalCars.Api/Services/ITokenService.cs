using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public interface ITokenService
    {
        string CreateToken(User user);
    }
}
