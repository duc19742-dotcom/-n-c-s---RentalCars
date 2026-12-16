using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RentalCars.Api.Dtos;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/rental-bookings"), Authorize]
    public class RentalBookingsController : ControllerBase
    {
        private readonly IRentalBookingService _bookings;
        private readonly IBookingTransactionService _transactions;
        private readonly ICancellationService _cancellations;
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private bool Staff => User.IsInRole("Admin") || User.IsInRole("Employee");
        public RentalBookingsController(IRentalBookingService bookings, IBookingTransactionService transactions, ICancellationService cancellations)
        {
            _bookings = bookings;
            _transactions = transactions;
            _cancellations = cancellations;
        }
        [HttpGet] public async Task<IActionResult> List([FromQuery] bool asHost = false) => Ok(await _bookings.ListAsync(UserId, asHost, Staff));
        [HttpGet("{id:int}")] public async Task<IActionResult> Details(int id) => Ok(await _bookings.DetailsAsync(id, UserId, Staff));
        [HttpPost("{id:int}/host-decision")]
        public async Task<IActionResult> Decide(int id, ReviewHostDto dto)
        {
            await _bookings.DecideAsync(id, UserId, User.IsInRole("Admin"), dto);
            return Ok();
        }
        [HttpPost("{id:int}/transactions")] public async Task<IActionResult> CreateTransaction(int id, CreateTransactionDto dto) => Ok(new { id = await _transactions.CreateAsync(id, UserId, dto) });
        // Một bước "Thanh toán": trả về khoản chờ chuyển kèm nội dung để dựng mã VietQR.
        [HttpPost("{id:int}/pay")] public async Task<IActionResult> Pay(int id, PayDto dto) => Ok(await _transactions.PayAsync(id, UserId, dto));
        [HttpGet("refund-account/last")] public async Task<IActionResult> LastRefundAccount() => Ok(await _bookings.LastRefundAccountAsync(UserId));
        [HttpPost("{id:int}/transactions/{transactionId:int}/transferred")]
        public async Task<IActionResult> Transferred(int id, int transactionId)
        {
            await _transactions.MarkTransferredAsync(id, transactionId, UserId);
            return Ok();
        }
        [HttpPost("{id:int}/transactions/{transactionId:int}/review"), Authorize(Roles = "Admin,Employee")]
        public async Task<IActionResult> ReviewTransaction(int id, int transactionId, TransactionReviewDto dto)
        {
            await _transactions.ReviewAsync(id, transactionId, UserId, dto);
            return Ok();
        }
        [HttpPost("{id:int}/no-show")]
        public async Task<IActionResult> NoShow(int id, CancellationDto dto)
        {
            await _cancellations.ReportNoShowAsync(id, UserId, dto);
            return Ok();
        }
        [HttpPut("{id:int}/refund-account")]
        public async Task<IActionResult> RefundAccount(int id, RefundAccountDto dto)
        {
            await _cancellations.SetRefundAccountAsync(id, UserId, dto);
            return Ok();
        }
        [HttpPost("{id:int}/cancellation")]
        public async Task<IActionResult> RequestCancellation(int id, CancellationDto dto)
        {
            await _cancellations.RequestAsync(id, UserId, Staff, dto);
            return Ok();
        }
        [HttpPost("{id:int}/cancellation/review"), Authorize(Roles = "Admin,Employee")]
        public async Task<IActionResult> ReviewCancellation(int id, ReviewHostDto dto)
        {
            await _cancellations.ReviewAsync(id, UserId, dto);
            return Ok();
        }
        [HttpPost("{id:int}/transactions/{transactionId:int}/refund"), Authorize(Roles = "Admin,Employee")]
        public async Task<IActionResult> Refund(int id, int transactionId, TransactionReviewDto dto)
        {
            await _cancellations.CompleteRefundAsync(id, transactionId, UserId, dto);
            return Ok();
        }
    }
}
