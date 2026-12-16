using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using RentalCars.Api.Options;
namespace RentalCars.Api.Controllers
{
    [ApiController, Route("api/public-settings")]
    public class PublicSettingsController : ControllerBase
    {
        private readonly RentalPolicyOptions _policy;
        private readonly BusinessOptions _business;
        private readonly IConfiguration _configuration;
        private readonly BankWebhookOptions _webhook;
        public PublicSettingsController(IOptions<RentalPolicyOptions> policy, IOptions<BusinessOptions> business, IConfiguration configuration, IOptions<BankWebhookOptions> webhook)
        {
            _policy = policy.Value;
            _business = business.Value;
            _configuration = configuration;
            _webhook = webhook.Value;
        }
        [HttpGet]
        public IActionResult Get() => Ok(new
        {
            business = _business,
            policy = _policy,
            bank = new
            {
                name = _configuration["BankTransferSettings:BankName"],
                account = _configuration["BankTransferSettings:AccountNumber"],
                holder = _configuration["BankTransferSettings:AccountHolder"],
                // Mã BIN ngân hàng theo chuẩn VietQR (Napas) để trình duyệt tự dựng mã QR có sẵn số tiền.
                bin = _configuration["BankTransferSettings:BankBin"]
            },
            payments = new
            {
                autoConfirm = !string.IsNullOrEmpty(_webhook.ApiKey),
                simulation = _webhook.AllowSimulation
            }
        });
    }
}
