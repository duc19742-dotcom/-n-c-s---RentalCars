using System.Net;
using System.Net.Mail;

namespace RentalCars.Api.Services
{
    public class EmailService : IEmailService
    {
        private readonly IConfiguration _configuration;

        public EmailService(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        // Thư thông báo: tiêu đề, nội dung và nút mở đúng trang trong web.
        public Task SendNotificationEmailAsync(string email, string subject, string body, string? page = null)
        {
            var site = (_configuration["EmailSettings:LinkBaseUrl"] ?? "").TrimEnd('/');
            var link = Uri.TryCreate(site, UriKind.Absolute, out _) && !string.IsNullOrEmpty(page) ? $"{site}/{page}" : "";
            return SendAsync(email, subject, Layout(subject, WebUtility.HtmlEncode(body).Replace("\n", "<br>"), link, "Mở trên Rental Cars"), body + (link == "" ? "" : "\n" + link));
        }
        public Task SendOtpEmailAsync(string toEmail, string otpCode)
        {
            const string subject = "Mã xác nhận đặt lại mật khẩu";
            var html = Layout(subject, "Nhập mã dưới đây để đặt mật khẩu mới. Mã có hiệu lực trong 5 phút." +
                $"<div style='font-size:30px;font-weight:700;letter-spacing:8px;margin:20px 0;color:#15171a'>{otpCode}</div>" +
                "Nếu bạn không yêu cầu, hãy bỏ qua thư này. Đừng gửi mã cho bất kỳ ai.");
            return SendAsync(toEmail, subject, html, $"Mã xác nhận của bạn là {otpCode}, có hiệu lực trong 5 phút.");
        }
        public static string Layout(string heading, string bodyHtml, string link = "", string button = "") => $"""
            <div style="margin:0;padding:24px 12px;background:#f4f1ec;font-family:Arial,Helvetica,sans-serif;color:#15171a">
              <div style="max-width:560px;margin:auto;background:#ffffff;border:1px solid #e4ded4">
                <div style="padding:18px 26px;border-bottom:3px solid #c2582b;font-size:18px;font-weight:700">Rental Cars</div>
                <div style="padding:26px">
                  <h1 style="margin:0 0 14px;font-size:20px;line-height:1.35">{WebUtility.HtmlEncode(heading)}</h1>
                  <div style="font-size:15px;line-height:1.65">{bodyHtml}</div>
                  {(link == "" ? "" : $"<p style='margin:24px 0 0'><a href='{WebUtility.HtmlEncode(link)}' style='display:inline-block;background:#c2582b;color:#ffffff;text-decoration:none;padding:12px 22px;font-size:15px;font-weight:700'>{WebUtility.HtmlEncode(button)}</a></p>")}
                </div>
                <div style="padding:16px 26px;border-top:1px solid #e4ded4;font-size:12px;color:#6b665e">Thư tự động từ Rental Cars. Cần giúp đỡ, hãy mở mục Hỗ trợ trên web.</div>
              </div>
            </div>
            """;
        private async Task SendAsync(string to, string subject, string html, string text)
        {
            using var message = new MailMessage();
            message.From = new MailAddress(_configuration["EmailSettings:SenderEmail"]!, _configuration["EmailSettings:SenderName"]);
            message.To.Add(to);
            message.Subject = subject;
            message.SubjectEncoding = System.Text.Encoding.UTF8;
            // Bản chữ thuần cho trình đọc thư không hiển thị HTML.
            message.AlternateViews.Add(AlternateView.CreateAlternateViewFromString(text, System.Text.Encoding.UTF8, "text/plain"));
            message.AlternateViews.Add(AlternateView.CreateAlternateViewFromString(html, System.Text.Encoding.UTF8, "text/html"));
            using var client = new SmtpClient(_configuration["EmailSettings:SmtpServer"], int.Parse(_configuration["EmailSettings:Port"] ?? "587"));
            client.Credentials = new NetworkCredential(_configuration["EmailSettings:Username"], _configuration["EmailSettings:Password"]);
            client.EnableSsl = true;
            client.Timeout = 30000;
            await client.SendMailAsync(message);
        }
    }
}
