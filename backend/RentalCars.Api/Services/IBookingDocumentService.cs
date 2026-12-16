namespace RentalCars.Api.Services
{
    public interface IBookingDocumentService
    {
        Task<string> ContractAsync(int bookingId, int userId, bool isStaff);
        Task<string> ImagePathAsync(int bookingId, int userId, bool isStaff, string source);
    }
}
