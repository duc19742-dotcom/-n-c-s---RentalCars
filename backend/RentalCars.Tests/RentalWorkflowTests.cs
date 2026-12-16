using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Moq;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
using RentalCars.Api.Services;

namespace RentalCars.Tests;

public class RentalWorkflowTests
{
    private readonly Mock<IBookingRepository> bookings = new();
    private readonly Mock<IPaymentRepository> payments = new();
    private readonly Mock<IEmailService> email = new();
    private PaymentService PaymentService() => new(payments.Object, bookings.Object,
        new ConfigurationBuilder().Build(), email.Object);

    [Fact]
    public async Task CannotCreatePaymentForAnotherCustomer()
    {
        bookings.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Booking { Id = 1, UserId = 2 });
        var result = await PaymentService().CreateFromBookingAsync(new()
        {
            BookingId = 1
        }, 3);
        Assert.False(result.Success);
        payments.Verify(x => x.AddAsync(It.IsAny<Payment>()), Times.Never);
    }

    [Theory]
    [InlineData("Cancelled")]
    [InlineData("InProgress")]
    [InlineData("Completed")]
    public async Task CannotCreatePaymentForClosedOrActiveRental(string status)
    {
        bookings.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Booking { Id = 1, UserId = 2, Status = status });
        Assert.False((await PaymentService().CreateFromBookingAsync(new()
        {
            BookingId = 1
        }, 2)).Success);
    }

    [Fact]
    public async Task CustomerCannotReadAnotherCustomersPaymentButStaffCan()
    {
        payments.Setup(x => x.GetByBookingIdAsync(1)).ReturnsAsync(new Payment { Booking = new() { UserId = 2 } });
        Assert.Null(await PaymentService().GetByBookingIdAsync(1, 3, false));
        Assert.NotNull(await PaymentService().GetByBookingIdAsync(1, 3, true));
    }

    [Fact]
    public async Task CustomerCannotMarkAnotherCustomersTransfer()
    {
        payments.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Payment { Booking = new() { UserId = 2 }, Status = "PendingTransfer" });
        Assert.False((await PaymentService().MarkTransferredAsync(1, "", 3)).Success);
        payments.Verify(x => x.UpdateAsync(It.IsAny<Payment>()), Times.Never);
    }

    [Theory]
    [InlineData("Cancelled")]
    [InlineData("InProgress")]
    [InlineData("Completed")]
    public async Task ConfirmingPaymentCannotReopenBooking(string status)
    {
        payments.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Payment { Booking = new() { Status = status }, Status = "PendingConfirmation" });
        Assert.False((await PaymentService().ConfirmPaymentAsync(1, "")).Success);
        payments.Verify(x => x.UpdateAsync(It.IsAny<Payment>()), Times.Never);
    }

    [Fact]
    public async Task ConfirmPaymentPersistsContractAndBookingTogetherEvenIfEmailFails()
    {
        var booking = new Booking { Id = 1, Status = "Pending", User = new() { Email = "test@example.com" } };
        var payment = new Payment { BookingId = 1, Booking = booking, Status = "PendingConfirmation" };
        payments.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(payment);
        payments.Setup(x => x.UpdateAsync(payment)).Callback(() =>
        {
            Assert.Equal("Paid", payment.Status);
            Assert.Equal("Confirmed", booking.Status);
            Assert.NotNull(booking.Contract);
        }).Returns(Task.CompletedTask);
        email.Setup(x => x.SendContractEmailAsync(It.IsAny<string>(), It.IsAny<Contract>(), booking, payment)).ThrowsAsync(new Exception("SMTP offline"));
        Assert.True((await PaymentService().ConfirmPaymentAsync(1, "")).Success);
        payments.Verify(x => x.UpdateAsync(payment), Times.Once);
    }

    [Theory]
    [InlineData("Pending", "Paid", true)]
    [InlineData("Confirmed", "PendingTransfer", true)]
    [InlineData("Confirmed", "Paid", false)]
    [InlineData("Cancelled", "Paid", true)]
    public async Task HandoverRequiresConfirmedPaidBookingWithContract(string status, string paymentStatus, bool hasContract)
    {
        bookings.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Booking { Status = status, Payment = new() { Status = paymentStatus }, Contract = hasContract ? new() : null });
        var reports = new Mock<IHandoverReportRepository>();
        var service = new HandoverReportService(reports.Object, bookings.Object);
        Assert.False((await service.CreateAsync(new()
        {
            BookingId = 1
        })).Success);
        reports.Verify(x => x.AddAsync(It.IsAny<HandoverReport>()), Times.Never);
    }

    [Theory]
    [InlineData("Pending", false)]
    [InlineData("Confirmed", false)]
    [InlineData("InProgress", false)]
    [InlineData("Completed", true)]
    public async Task CannotReturnBeforeHandoverOrReturnTwice(string status, bool hasHandover)
    {
        bookings.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Booking { Status = status, HandoverReport = hasHandover ? new() : null });
        var reports = new Mock<IReturnReportRepository>();
        var service = new ReturnReportService(reports.Object, bookings.Object);
        Assert.False((await service.CreateAsync(new()
        {
            BookingId = 1
        })).Success);
        reports.Verify(x => x.AddAsync(It.IsAny<ReturnReport>()), Times.Never);
    }

    [Theory]
    [InlineData(-1, 0)]
    [InlineData(0, -1)]
    public async Task NegativeFeesAreRejected(int lateFee, int damageFee)
    {
        var service = new ReturnReportService(Mock.Of<IReturnReportRepository>(), bookings.Object);
        Assert.False((await service.CreateAsync(new()
        {
            LateFee = lateFee,
            DamageFee = damageFee
        })).Success);
    }

    [Fact]
    public async Task PaidConfirmedBookingCanBeHandedOver()
    {
        bookings.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Booking { Status = "Confirmed", Payment = new() { Status = "Paid" }, Contract = new() });
        var reports = new Mock<IHandoverReportRepository>();
        reports.Setup(x => x.AddAsync(It.IsAny<HandoverReport>())).ReturnsAsync(new HandoverReport { Id = 10 });
        reports.Setup(x => x.GetByIdAsync(10)).ReturnsAsync(new HandoverReport { Id = 10 });
        Assert.True((await new HandoverReportService(reports.Object, bookings.Object).CreateAsync(new()
        {
            BookingId = 1
        })).Success);
    }

    [Fact]
    public async Task ActiveRentalCanBeReturned()
    {
        bookings.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Booking { Status = "InProgress", HandoverReport = new() });
        var reports = new Mock<IReturnReportRepository>();
        reports.Setup(x => x.AddAsync(It.IsAny<ReturnReport>())).ReturnsAsync(new ReturnReport { Id = 10 });
        reports.Setup(x => x.GetByIdAsync(10)).ReturnsAsync(new ReturnReport { Id = 10 });
        Assert.True((await new ReturnReportService(reports.Object, bookings.Object).CreateAsync(new()
        {
            BookingId = 1
        })).Success);
    }

    [Fact]
    public async Task CustomerCanMarkTheirOwnPendingTransfer()
    {
        var payment = new Payment { Booking = new() { UserId = 2, Status = "Confirmed" }, Status = "PendingTransfer" };
        payments.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(payment);
        Assert.True((await PaymentService().MarkTransferredAsync(1, "Đã chuyển khoản", 2)).Success);
        Assert.Equal("PendingConfirmation", payment.Status);
        payments.Verify(x => x.UpdateAsync(payment), Times.Once);
    }

    [Fact]
    public void UserSerializationNeverIncludesPasswordHash()
    {
        var json = JsonSerializer.Serialize(new User { PasswordHash = "secret-hash" });
        Assert.DoesNotContain("secret-hash", json);
        Assert.DoesNotContain("PasswordHash", json);
    }

    [Fact]
    public void EmptyLicenseSubmissionIsInvalid()
    {
        var errors = new List<ValidationResult>();
        var dto = new SubmitDriverLicenseDto();
        Assert.False(Validator.TryValidateObject(dto, new ValidationContext(dto), errors, true));
        Assert.Contains(errors, x => x.MemberNames.Contains("FrontImageUrl"));
    }

    [Fact]
    public async Task ContractCannotBeCreatedBeforePayment()
    {
        bookings.Setup(x => x.GetByIdAsync(1)).ReturnsAsync(new Booking { Status = "Confirmed" });
        var service = new ContractService(Mock.Of<IContractRepository>(), bookings.Object);
        Assert.False((await service.CreateContractAsync(new()
        {
            BookingId = 1
        })).Success);
    }
}
