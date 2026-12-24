using RentalCars.Api.Models;

namespace RentalCars.Api.Repositories
{
    // Tạo đơn trong giao dịch khóa theo xe; mọi thao tác sau đó đi qua IRentalRepository.
    public interface IBookingRepository
    {
        Task<Booking> AddAsync(Booking booking);
    }
}
