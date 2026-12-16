using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rentalcars.api.Migrations
{
    /// <inheritdoc />
    public partial class MarketplaceOperatingPolicies : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ApprovedMaxSeats",
                table: "DriverLicenseVerifications",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ExpiresOn",
                table: "DriverLicenseVerifications",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LicenseClass",
                table: "DriverLicenseVerifications",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Category",
                table: "CancellationRequests",
                type: "nvarchar(max)",
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "EarlyReturnRefunds",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    BookingId = table.Column<int>(type: "int", nullable: false),
                    Amount = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ProposedByUserId = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    AcceptedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_EarlyReturnRefunds", x => x.Id);
                    table.ForeignKey(
                        name: "FK_EarlyReturnRefunds_Bookings_BookingId",
                        column: x => x.BookingId,
                        principalTable: "Bookings",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "PlatformAudits",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ActorUserId = table.Column<int>(type: "int", nullable: true),
                    EntityType = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    EntityId = table.Column<int>(type: "int", nullable: false),
                    Action = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Details = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PlatformAudits", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_EarlyReturnRefunds_BookingId",
                table: "EarlyReturnRefunds",
                column: "BookingId");
            // Hồ sơ cũ chưa có hạn/hạng được duyệt phải bổ sung, không tự suy đoán điều kiện lái xe.
            migrationBuilder.Sql(@"
                UPDATE DriverLicenseVerifications SET Status='Rejected', RejectionReason=N'Cần bổ sung hạng, hạn GPLX và điều kiện loại xe trước khi thuê chuyến mới'
                WHERE Status='Approved' AND (ExpiresOn IS NULL OR ApprovedMaxSeats IS NULL);
                UPDATE Users SET IsDriverLicenseVerified=0, DriverLicenseStatus='Rejected'
                WHERE Id IN (SELECT UserId FROM DriverLicenseVerifications WHERE Status='Rejected');
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "EarlyReturnRefunds");

            migrationBuilder.DropTable(
                name: "PlatformAudits");

            migrationBuilder.DropColumn(
                name: "ApprovedMaxSeats",
                table: "DriverLicenseVerifications");

            migrationBuilder.DropColumn(
                name: "ExpiresOn",
                table: "DriverLicenseVerifications");

            migrationBuilder.DropColumn(
                name: "LicenseClass",
                table: "DriverLicenseVerifications");

            migrationBuilder.DropColumn(
                name: "Category",
                table: "CancellationRequests");
        }
    }
}
