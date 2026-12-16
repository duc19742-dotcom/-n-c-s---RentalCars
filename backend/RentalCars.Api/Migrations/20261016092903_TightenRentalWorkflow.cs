using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rentalcars.api.Migrations
{
    /// <inheritdoc />
    public partial class TightenRentalWorkflow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                IF EXISTS (SELECT 1 FROM Users WHERE LEN(Email) > 254)
                    THROW 51000, N'Email vượt quá 254 ký tự. Kiểm tra dữ liệu trước khi cập nhật.', 1;
                IF EXISTS (SELECT 1 FROM Cars WHERE LEN(LicensePlate) > 32)
                    THROW 51000, N'Biển số vượt quá 32 ký tự. Kiểm tra dữ liệu trước khi cập nhật.', 1;
                IF EXISTS (SELECT 1 FROM PasswordResetOtps WHERE LEN(Email) > 450)
                    THROW 51000, N'Email OTP vượt quá giới hạn. Kiểm tra dữ liệu trước khi cập nhật.', 1;
                IF EXISTS (SELECT LOWER(LTRIM(RTRIM(Email))) FROM Users GROUP BY LOWER(LTRIM(RTRIM(Email))) HAVING COUNT(*) > 1)
                    THROW 51000, N'Có email trùng. Hợp nhất tài khoản trước khi cập nhật.', 1;
                IF EXISTS (SELECT UPPER(LTRIM(RTRIM(LicensePlate))) FROM Cars WHERE LTRIM(RTRIM(LicensePlate)) <> '' GROUP BY UPPER(LTRIM(RTRIM(LicensePlate))) HAVING COUNT(*) > 1)
                    THROW 51000, N'Có biển số trùng. Kiểm tra dữ liệu trước khi cập nhật.', 1;
                IF EXISTS (SELECT UserId FROM DriverLicenseVerifications GROUP BY UserId HAVING COUNT(*) > 1)
                    THROW 51000, N'Một tài khoản có nhiều hồ sơ GPLX. Kiểm tra trước khi cập nhật.', 1;
                UPDATE Users SET Email = LOWER(LTRIM(RTRIM(Email)));
                UPDATE Cars SET LicensePlate = UPPER(LTRIM(RTRIM(LicensePlate)));
                UPDATE PasswordResetOtps SET IsUsed = 1;
            ");

            migrationBuilder.DropIndex(
                name: "IX_DriverLicenseVerifications_UserId",
                table: "DriverLicenseVerifications");

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "Users",
                type: "nvarchar(254)",
                maxLength: 254,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AddColumn<byte[]>(
                name: "RowVersion",
                table: "Payments",
                type: "rowversion",
                rowVersion: true,
                nullable: false,
                defaultValue: new byte[0]);

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "PasswordResetOtps",
                type: "nvarchar(450)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AddColumn<int>(
                name: "FailedAttempts",
                table: "PasswordResetOtps",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<byte[]>(
                name: "RowVersion",
                table: "DriverLicenseVerifications",
                type: "rowversion",
                rowVersion: true,
                nullable: false,
                defaultValue: new byte[0]);

            migrationBuilder.AlterColumn<string>(
                name: "LicensePlate",
                table: "Cars",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(max)");

            migrationBuilder.AddColumn<byte[]>(
                name: "RowVersion",
                table: "Bookings",
                type: "rowversion",
                rowVersion: true,
                nullable: false,
                defaultValue: new byte[0]);

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_PasswordResetOtps_Email",
                table: "PasswordResetOtps",
                column: "Email");

            migrationBuilder.CreateIndex(
                name: "IX_DriverLicenseVerifications_UserId",
                table: "DriverLicenseVerifications",
                column: "UserId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Cars_LicensePlate",
                table: "Cars",
                column: "LicensePlate",
                unique: true,
                filter: "[LicensePlate] <> ''");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_Email",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_PasswordResetOtps_Email",
                table: "PasswordResetOtps");

            migrationBuilder.DropIndex(
                name: "IX_DriverLicenseVerifications_UserId",
                table: "DriverLicenseVerifications");

            migrationBuilder.DropIndex(
                name: "IX_Cars_LicensePlate",
                table: "Cars");

            migrationBuilder.DropColumn(
                name: "RowVersion",
                table: "Payments");

            migrationBuilder.DropColumn(
                name: "FailedAttempts",
                table: "PasswordResetOtps");

            migrationBuilder.DropColumn(
                name: "RowVersion",
                table: "DriverLicenseVerifications");

            migrationBuilder.DropColumn(
                name: "RowVersion",
                table: "Bookings");

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "Users",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(254)",
                oldMaxLength: 254);

            migrationBuilder.AlterColumn<string>(
                name: "Email",
                table: "PasswordResetOtps",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(450)");

            migrationBuilder.AlterColumn<string>(
                name: "LicensePlate",
                table: "Cars",
                type: "nvarchar(max)",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "nvarchar(32)",
                oldMaxLength: 32);

            migrationBuilder.CreateIndex(
                name: "IX_DriverLicenseVerifications_UserId",
                table: "DriverLicenseVerifications",
                column: "UserId");
        }
    }
}
