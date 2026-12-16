using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rentalcars.api.Migrations
{
    /// <inheritdoc />
    public partial class SimplifiedBookingFlow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "AutoConfirmed",
                table: "ReturnReports",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "CustomerPhotoUrlsJson",
                table: "ReturnReports",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<bool>(
                name: "AutoConfirmed",
                table: "HandoverReports",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "CustomerPhotoUrlsJson",
                table: "HandoverReports",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "DepositMethod",
                table: "Cars",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "CashAtPickup");

            migrationBuilder.AddColumn<bool>(
                name: "InstantBook",
                table: "Cars",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "DepositMethod",
                table: "Bookings",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "CashAtPickup");

            migrationBuilder.AddColumn<bool>(
                name: "InstantBooked",
                table: "Bookings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "PaymentPlan",
                table: "Bookings",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "Deposit");

            migrationBuilder.AddColumn<DateTime>(
                name: "SecurityCollectedAt",
                table: "Bookings",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SecurityNote",
                table: "Bookings",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateTime>(
                name: "SecurityReturnedAt",
                table: "Bookings",
                type: "datetime2",
                nullable: true);

            // Đơn cũ đã chuyển tiền bảo đảm qua sàn tiếp tục quy trình cũ (sàn hoàn cọc).
            migrationBuilder.Sql("UPDATE Bookings SET DepositMethod = 'Platform' WHERE EXISTS (SELECT 1 FROM BookingTransactions t WHERE t.BookingId = Bookings.Id AND t.Kind = 'SecurityDeposit' AND t.Status IN ('Paid', 'PendingConfirmation'))");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AutoConfirmed",
                table: "ReturnReports");

            migrationBuilder.DropColumn(
                name: "CustomerPhotoUrlsJson",
                table: "ReturnReports");

            migrationBuilder.DropColumn(
                name: "AutoConfirmed",
                table: "HandoverReports");

            migrationBuilder.DropColumn(
                name: "CustomerPhotoUrlsJson",
                table: "HandoverReports");

            migrationBuilder.DropColumn(
                name: "DepositMethod",
                table: "Cars");

            migrationBuilder.DropColumn(
                name: "InstantBook",
                table: "Cars");

            migrationBuilder.DropColumn(
                name: "DepositMethod",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "InstantBooked",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "PaymentPlan",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "SecurityCollectedAt",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "SecurityNote",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "SecurityReturnedAt",
                table: "Bookings");
        }
    }
}
