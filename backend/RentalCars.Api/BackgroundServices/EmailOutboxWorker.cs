using RentalCars.Api.Repositories;
using RentalCars.Api.Services;
namespace RentalCars.Api.BackgroundServices
{
    public class EmailOutboxWorker : BackgroundService
    {
        private readonly IServiceScopeFactory _scopes;
        private readonly ILogger<EmailOutboxWorker> _logger;
        private readonly IConfiguration _configuration;
        public EmailOutboxWorker(IServiceScopeFactory scopes, ILogger<EmailOutboxWorker> logger, IConfiguration configuration)
        {
            _scopes = scopes;
            _logger = logger;
            _configuration = configuration;
        }
        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
            while (await timer.WaitForNextTickAsync(stoppingToken))
            {
                if (!bool.TryParse(_configuration["EmailSettings:EnableOutbox"], out var enabled) || !enabled)
                    continue;
                try
                {
                    using var scope = _scopes.CreateScope();
                    var repository = scope.ServiceProvider.GetRequiredService<IEmailOutboxRepository>();
                    var sender = scope.ServiceProvider.GetRequiredService<IEmailService>();
                    foreach (var email in await repository.ClaimAsync())
                    {
                        var sent = false;
                        try
                        {
                            await sender.SendNotificationEmailAsync(email.Recipient, email.Subject, email.Body, email.BookingId == null ? "notifications.html" : $"trip.html?id={email.BookingId}");
                            sent = true;
                        }
                        catch (Exception ex) { _logger.LogWarning(ex, "Không gửi được email outbox {EmailId}", email.Id); }
                        await repository.FinishAsync(email.Id, sent);
                    }
                }
                catch (Exception ex) { _logger.LogError(ex, "Lỗi vòng xử lý email outbox"); }
            }
        }
    }
}
