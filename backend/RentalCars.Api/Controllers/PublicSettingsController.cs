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
            // Không trả hoa hồng sàn: đó là thỏa thuận giữa sàn và chủ xe.
            policy = new
            {
                _policy.Version,
                _policy.HoldMinutes,
                _policy.HostResponseHours,
                _policy.HandoverOpenHours,
                _policy.HandoverAutoConfirmHours,
                _policy.ReturnAutoConfirmHours,
                _policy.TurnaroundMinutes,
                _policy.DepositPercent,
                _policy.DeliveryFee,
                _policy.DeliveryFeePerKm,
                _policy.DeliveryMinFee,
                _policy.DeliveryMaxKm,
                _policy.MaxRentalDays,
                _policy.LateFeePerHour,
                _policy.LateGraceMinutes,
                _policy.LateFullDayAfterHours,
                _policy.FreeCancelMinutes,
                _policy.NoShowFeePercent,
                cancelTiers = _policy.EffectiveCancelTiers(),
                _policy.AcceptBookings,
                _policy.PoliciesApproved
            },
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
