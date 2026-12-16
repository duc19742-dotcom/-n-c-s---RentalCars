using RentalCars.Api.Dtos;
namespace RentalCars.Api.Services
{
    public interface IBookingTransactionService
    {
        Task<int> CreateAsync(int bookingId, int userId, CreateTransactionDto dto);
        Task MarkTransferredAsync(int bookingId, int transactionId, int userId);
        Task ReviewAsync(int bookingId, int transactionId, int staffId, TransactionReviewDto dto);
        Task<object> PayAsync(int bookingId, int userId, PayDto dto);
        Task<string> ReceiveBankTransferAsync(BankTransferDto dto, string provider);
        Task<string> SimulateAsync(int bookingId, int transactionId, int userId, bool isStaff);
    }
}
