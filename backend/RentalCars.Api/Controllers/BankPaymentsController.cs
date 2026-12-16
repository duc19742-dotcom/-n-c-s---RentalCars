using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using RentalCars.Api.Dtos;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
using RentalCars.Api.Services;
namespace RentalCars.Api.Controllers
{
    // Tự động xác nhận chuyển khoản: cổng SePay gọi webhook khi tài khoản nhận tiền.
    // Header: "Authorization: Apikey <khóa>" (khóa cấu hình ở BankWebhook:ApiKey).
    [ApiController, Route("api/payments")]
    public class BankPaymentsController : ControllerBase
    {
        private readonly IBookingTransactionService _transactions;
        private readonly IRentalRepository _repository;
        private readonly BankWebhookOptions _options;
        public BankPaymentsController(IBookingTransactionService transactions, IRentalRepository repository, IOptions<BankWebhookOptions> options)
        {
            _transactions = transactions;
            _repository = repository;
            _options = options.Value;
        }
        private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        private bool Staff => User.IsInRole("Admin") || User.IsInRole("Employee");

        [HttpPost("bank-webhook"), AllowAnonymous]
        public async Task<IActionResult> Webhook(BankTransferDto dto)
        {
            if (string.IsNullOrEmpty(_options.ApiKey))
                return NotFound();
            var header = Request.Headers.Authorization.ToString();
            var expected = "Apikey " + _options.ApiKey;
            if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(header), Encoding.UTF8.GetBytes(expected)))
                return Unauthorized();
            var result = await _transactions.ReceiveBankTransferAsync(dto, "SEPAY");
            // SePay coi phản hồi 2xx có success=true là đã nhận, không gửi lại.
            return Ok(new { success = true, result });
        }

        // Demo: giả lập ngân hàng báo tiền về cho một khoản đang chờ (chỉ bật khi AllowSimulation).
        [HttpPost("simulate/{bookingId:int}/{transactionId:int}"), Authorize]
        public async Task<IActionResult> Simulate(int bookingId, int transactionId) =>
            Ok(new { result = await _transactions.SimulateAsync(bookingId, transactionId, UserId, Staff) });

        // Tiền đã về nhưng không khớp đơn nào (sai nội dung, đơn đã hủy...): nhân viên xử lý thủ công.
        [HttpGet("unmatched"), Authorize(Roles = "Admin,Employee")]
        public async Task<IActionResult> Unmatched() => Ok(await _repository.UnmatchedTransfersAsync());
    }
}
