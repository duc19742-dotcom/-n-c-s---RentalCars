using System.Net;
using System.Net.Mail;
using RentalCars.Api.Models;

namespace RentalCars.Api.Services
{
    public class EmailService : IEmailService
    {
        private readonly IConfiguration _configuration;

        public EmailService(IConfiguration configuration)
        {
            _configuration = configuration;
        }

        public async Task SendNotificationEmailAsync(string email, string subject, string body)
        {
            using var message = new MailMessage();
            message.From = new MailAddress(_configuration["EmailSettings:SenderEmail"]!, _configuration["EmailSettings:SenderName"]);
            message.To.Add(email);
            message.Subject = subject;
            message.Body = body;
            using var client = new SmtpClient(_configuration["EmailSettings:SmtpServer"], int.Parse(_configuration["EmailSettings:Port"] ?? "587"));
            client.Credentials = new NetworkCredential(_configuration["EmailSettings:Username"], _configuration["EmailSettings:Password"]);
            client.EnableSsl = true;
            client.Timeout = 30000;
            await client.SendMailAsync(message);
        }
        public async Task SendOtpEmailAsync(string toEmail, string otpCode)
        {
            var smtpServer = _configuration["EmailSettings:SmtpServer"];
            var port = int.Parse(_configuration["EmailSettings:Port"]!);
            var senderName = _configuration["EmailSettings:SenderName"];
            var senderEmail = _configuration["EmailSettings:SenderEmail"];
            var username = _configuration["EmailSettings:Username"];
            var password = _configuration["EmailSettings:Password"];

            using var message = new MailMessage();
            message.From = new MailAddress(senderEmail!, senderName);
            message.To.Add(toEmail);
            message.Subject = "Ma OTP dat lai mat khau";
            message.Body = $"Ma OTP cua ban la: {otpCode}\nMa co hieu luc trong 5 phut.";

            using var smtpClient = new SmtpClient(smtpServer, port);
            smtpClient.Credentials = new NetworkCredential(username, password);
            smtpClient.EnableSsl = true;

            await smtpClient.SendMailAsync(message);
        }
        public async Task SendContractEmailAsync(
            string toEmail,
            Contract contract,
            Booking booking,
            Payment payment)
        {
            var smtpServer = _configuration["EmailSettings:SmtpServer"];
            var port = int.Parse(_configuration["EmailSettings:Port"]!);
            var senderName = _configuration["EmailSettings:SenderName"];
            var senderEmail = _configuration["EmailSettings:SenderEmail"];
            var username = _configuration["EmailSettings:Username"];
            var password = _configuration["EmailSettings:Password"];

            var customerName = WebUtility.HtmlEncode(booking.User.FullName);
            var customerEmail = WebUtility.HtmlEncode(booking.User.Email);
            var phoneNumber = WebUtility.HtmlEncode(booking.User.PhoneNumber);
            var carName = WebUtility.HtmlEncode($"{booking.Car.Brand} {booking.Car.Model}");
            var licensePlate = WebUtility.HtmlEncode(booking.Car.LicensePlate);
            var deliveryAddress = WebUtility.HtmlEncode(booking.DeliveryAddress ?? "");
            var terms = WebUtility.HtmlEncode(contract.Terms).Replace("\n", "<br>");

            var rentalDays = (booking.EndDate.Date - booking.StartDate.Date).Days;

            var pickupInformation = booking.PickupMethod == "Delivery"
                ? $"Giao xe tận nơi - {deliveryAddress}"
                : $"Tự đến nhận xe - {WebUtility.HtmlEncode(booking.Car.RentalLocation)}";

            using var message = new MailMessage();
            message.From = new MailAddress(senderEmail!, senderName);
            message.To.Add(toEmail);
            message.Subject = $"[Rental Cars] Hợp đồng thuê xe {contract.ContractNumber}";
            message.IsBodyHtml = true;

            message.Body = $"""
                <div style="font-family:Arial,sans-serif;max-width:720px;margin:auto;color:#172033;">
                    <div style="background:#0f5274;color:white;padding:28px;border-radius:16px 16px 0 0;">
                        <h1 style="margin:0;font-size:25px;">HỢP ĐỒNG THUÊ XE TỰ LÁI</h1>
                        <p style="margin:10px 0 0;">Số hợp đồng: <strong>{contract.ContractNumber}</strong></p>
                    </div>

                    <div style="border:1px solid #dbe5ed;padding:26px;border-radius:0 0 16px 16px;">
                        <h2 style="font-size:18px;">Thông tin khách hàng</h2>
                        <p><strong>Họ và tên:</strong> {customerName}</p>
                        <p><strong>Email:</strong> {customerEmail}</p>
                        <p><strong>Số điện thoại:</strong> {phoneNumber}</p>
                        <p><strong>GPLX:</strong> Đã xác minh</p>

                        <hr style="border:none;border-top:1px solid #e2e8f0;margin:22px 0;">

                        <h2 style="font-size:18px;">Thông tin xe thuê</h2>
                        <p><strong>Xe:</strong> {carName}</p>
                        <p><strong>Biển số xe:</strong> {licensePlate}</p>
                        <p><strong>Ngày nhận:</strong> {booking.StartDate:dd/MM/yyyy}</p>
                        <p><strong>Ngày trả:</strong> {booking.EndDate:dd/MM/yyyy}</p>
                        <p><strong>Số ngày thuê:</strong> {rentalDays} ngày</p>
                        <p><strong>Giao nhận xe:</strong> {pickupInformation}</p>

                        <hr style="border:none;border-top:1px solid #e2e8f0;margin:22px 0;">

                        <h2 style="font-size:18px;">Thông tin thanh toán</h2>
                        <p><strong>Đơn giá:</strong> {((booking.TotalPrice - booking.DeliveryFee) / Math.Max(1, rentalDays)):N0} VND/ngày</p>
                        <p><strong>Phí giao xe:</strong> {booking.DeliveryFee:N0} VND</p>
                        <p><strong>Tổng tiền đã thanh toán:</strong> {payment.Amount:N0} VND</p>
                        <p><strong>Mã giao dịch:</strong> {payment.TransactionCode}</p>
                        <p><strong>Trạng thái:</strong> Đã xác nhận thanh toán</p>

                        <hr style="border:none;border-top:1px solid #e2e8f0;margin:22px 0;">

                        <h2 style="font-size:18px;">Điều khoản thuê xe</h2>
                        <p style="line-height:1.7;">{terms}</p>

                        <p style="margin-top:26px;color:#526174;">
                            Hợp đồng có hiệu lực kể từ thời điểm Rental Cars xác nhận thanh toán.
                            Vui lòng mang giấy phép lái xe khi nhận xe.
                        </p>
                    </div>
                </div>
                """;

            using var smtpClient = new SmtpClient(smtpServer, port);
            smtpClient.Credentials = new NetworkCredential(username, password);
            smtpClient.EnableSsl = true;

            await smtpClient.SendMailAsync(message);
        }


    }
}
