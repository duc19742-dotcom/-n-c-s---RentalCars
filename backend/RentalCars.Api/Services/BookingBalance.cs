using RentalCars.Api.Models;
namespace RentalCars.Api.Services
{
    // Tính số dư từ các giao dịch đã đối soát, không dựa vào nút "đã chuyển" của khách.
    // RentalCash / ExtraFeeCash: tiền chủ xe thu trực tiếp lúc giao/trả xe, được trừ khi quyết toán.
    public static class BookingBalance
    {
        public static decimal Paid(Booking b, string kind) => b.Transactions.Where(t => t.Kind == kind && t.Status == "Paid").Sum(t => t.Amount);
        public static decimal RentalPaid(Booking b) => string.IsNullOrEmpty(b.QuoteSnapshot) && b.Payment?.Status == "Paid"
            ? b.Payment.Amount + Paid(b, "Rental") + Paid(b, "RentalCash") : Paid(b, "Rental") + Paid(b, "RentalCash");
        public static decimal RentalNet(Booking b) => RentalPaid(b) - Paid(b, "RefundRental");
        public static decimal SecurityNet(Booking b) => Paid(b, "SecurityDeposit") - Paid(b, "RefundSecurity");
        public static decimal ExtraNet(Booking b) => Paid(b, "ExtraFee") + Paid(b, "ExtraFeeCash");
        public static decimal RentalDue(Booking b) => Math.Max(0, b.TotalPrice - RentalNet(b));
        // Tiền chủ xe đã cầm trực tiếp, không qua tài khoản của sàn.
        public static decimal HostCash(Booking b) => Paid(b, "RentalCash") + Paid(b, "ExtraFeeCash");
        // Đơn cũ (trước quy trình mới) chuyển tiền cọc qua sàn; đơn mới giao cọc trực tiếp cho chủ xe.
        public static bool SecurityViaPlatform(Booking b) => b.DepositMethod == "Platform";
    }
}
