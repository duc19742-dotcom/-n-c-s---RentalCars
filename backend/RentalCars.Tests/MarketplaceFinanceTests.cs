using Microsoft.Extensions.Options;
using Moq;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
using RentalCars.Api.Services;
namespace RentalCars.Tests;

public class MarketplaceFinanceTests
{
    // Fake chỉ thực thi nghiệp vụ trong callback; không thay thế kiểm thử khóa SQL Server.
    private static Mock<IRentalRepository> Repository(Booking booking)
    {
        var repo = new Mock<IRentalRepository>();
        repo.Setup(r => r.ChangeAsync(It.IsAny<int>(), It.IsAny<Func<Booking, Task<bool>>>()))
            .Returns((int id, Func<Booking, Task<bool>> mutate) => mutate(booking));
        repo.Setup(r => r.GetAsync(booking.Id)).ReturnsAsync(booking);
        return repo;
    }
    private static Booking Trip() => new()
    {
        Id = 1,
        UserId = 2,
        HostUserId = 3,
        Status = "AwaitingDeposit",
        QuoteSnapshot = "{}",
        TotalPrice = 1000,
        RentalSubtotal = 1000,
        DepositRequired = 300,
        SecurityDepositRequired = 500,
        CommissionAmount = 100,
        CommissionPercent = 10,
        User = new()
        {
            FullName = "Guest"
        },
        Car = new()
        {
            Brand = "Toyota",
            Model = "Vios"
        }
    };

    [Fact]
    public async Task DifferentCustomerCannotCreateCharge()
    {
        var b = Trip();
        await Assert.ThrowsAsync<BusinessRuleException>(() => new BookingTransactionService(Repository(b).Object).CreateAsync(1, 99, new() { Amount = 300 }));
    }
    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    [InlineData(299)]
    [InlineData(1001)]
    public async Task InitialRentalChargeMustMeetDepositAndNotExceedBalance(int amount)
    {
        var b = Trip();
        await Assert.ThrowsAsync<BusinessRuleException>(() => new BookingTransactionService(Repository(b).Object).CreateAsync(1, 2, new() { Amount = amount }));
    }
    [Fact]
    public async Task CustomerReportDoesNotConfirmPayment()
    {
        var b = Trip();
        b.Transactions.Add(new()
        {
            Id = 7,
            Amount = 300
        });
        await new BookingTransactionService(Repository(b).Object).MarkTransferredAsync(1, 7, 2);
        Assert.Equal("PendingConfirmation", b.Transactions.Single().Status);
        Assert.Equal("AwaitingDeposit", b.Status);
        Assert.Equal(0, BookingBalance.RentalPaid(b));
    }
    [Fact]
    public async Task ConfirmDepositCreatesContractButLeavesRentalBalance()
    {
        var b = Trip();
        b.Transactions.Add(new()
        {
            Id = 7,
            Amount = 300,
            Status = "PendingConfirmation"
        });
        await new BookingTransactionService(Repository(b).Object).ReviewAsync(1, 7, 9, new()
        {
            Approve = true,
            BankReference = "BANK-1"
        });
        Assert.Equal("Confirmed", b.Status);
        Assert.Equal(700, BookingBalance.RentalDue(b));
        Assert.NotNull(b.Contract);
        Assert.Equal("PartiallyPaid", b.Payment!.Status);
    }
    [Fact]
    public async Task CannotConfirmWithoutRealBankReference()
    {
        var b = Trip();
        b.Transactions.Add(new()
        {
            Id = 7,
            Amount = 300,
            Status = "PendingConfirmation"
        });
        await Assert.ThrowsAsync<BusinessRuleException>(() => new BookingTransactionService(Repository(b).Object).ReviewAsync(1, 7, 9, new() { Approve = true }));
    }
    [Fact]
    public async Task CannotConfirmTheSameChargeTwice()
    {
        var b = Trip();
        b.Transactions.Add(new()
        {
            Id = 7,
            Amount = 300,
            Status = "Paid"
        });
        await Assert.ThrowsAsync<BusinessRuleException>(() => new BookingTransactionService(Repository(b).Object).ReviewAsync(1, 7, 9, new() { Approve = true, BankReference = "x" }));
    }
    [Fact]
    public async Task HostCannotApproveAnotherHostsBooking()
    {
        var b = Trip();
        b.Status = "Pending";
        await Assert.ThrowsAsync<BusinessRuleException>(() => new RentalBookingService(Repository(b).Object, Options.Create(new RentalPolicyOptions())).DecideAsync(1, 99, false, new() { Approve = true }));
    }
    [Fact]
    public async Task HostCancellationRefundsRentalWithoutCustomerPenalty()
    {
        var b = Trip();
        b.Status = "Confirmed";
        b.QuoteSnapshot = System.Text.Json.JsonSerializer.Serialize(new QuoteDto { CancellationFeePercent = 50 });
        b.Transactions.Add(new()
        {
            Amount = 300,
            Status = "Paid"
        });
        b.Transactions.Add(new()
        {
            Kind = "SecurityDeposit",
            Amount = 500,
            Status = "Paid"
        });
        b.CancellationRequests.Add(new()
        {
            RequestedByUserId = 3
        });
        await new CancellationService(Repository(b).Object).ReviewAsync(1, 9, new()
        {
            Approve = true
        });
        Assert.Equal("Cancelled", b.Status);
        Assert.Equal(0, b.CancellationRequests.Single().Fee);
        Assert.Equal(300, b.Transactions.Single(t => t.Kind == "RefundRental").Amount);
        Assert.Equal(500, b.Transactions.Single(t => t.Kind == "RefundSecurity").Amount);
    }
    [Fact]
    public async Task CancellationWaitsForReportedTransferToBeReconciled()
    {
        var b = Trip();
        b.CancellationRequests.Add(new());
        b.Transactions.Add(new()
        {
            Status = "PendingConfirmation",
            Amount = 300
        });
        await Assert.ThrowsAsync<BusinessRuleException>(() => new CancellationService(Repository(b).Object).ReviewAsync(1, 9, new() { Approve = true }));
    }
    [Fact]
    public async Task RefundCannotBeRecordedBeforeCustomerProvidesDestination()
    {
        var b = Trip();
        b.Transactions.Add(new()
        {
            Id = 8,
            Kind = "RefundRental",
            Amount = 300,
            Status = "PendingRefund"
        });
        await Assert.ThrowsAsync<BusinessRuleException>(() => new CancellationService(Repository(b).Object).CompleteRefundAsync(1, 8, 9, new() { BankReference = "REF-1" }));
    }
    [Fact]
    public async Task SecurityDepositNeverBecomesHostPayout()
    {
        var b = Trip();
        b.Status = "Completed";
        b.Transactions.Add(new()
        {
            Kind = "Rental",
            Amount = 1000,
            Status = "Paid"
        });
        b.Transactions.Add(new()
        {
            Kind = "SecurityDeposit",
            Amount = 500,
            Status = "Paid"
        });
        var repo = Repository(b);
        repo.Setup(r => r.HostAsync(3)).ReturnsAsync(new HostProfile { UserId = 3, Status = "Approved", BankAccount = "123456" });
        HostPayout? payout = null;
        repo.Setup(r => r.AddPayout(It.IsAny<HostPayout>())).Callback<HostPayout>(p => payout = p);
        await new HostPayoutService(repo.Object).CreateAsync(1, 9);
        Assert.NotNull(payout);
        Assert.Equal(1000, payout.GrossRental);
        Assert.Equal(100, payout.Commission);
        Assert.Equal(900, payout.Amount);
    }
    [Fact]
    public async Task DisputeBlocksPayout()
    {
        var b = Trip();
        b.Status = "Completed";
        b.Transactions.Add(new()
        {
            Amount = 1000,
            Status = "Paid"
        });
        var repo = Repository(b);
        repo.Setup(r => r.HasOpenDisputesAsync(1)).ReturnsAsync(true);
        await Assert.ThrowsAsync<BusinessRuleException>(() => new HostPayoutService(repo.Object).CreateAsync(1, 9));
    }
    [Fact]
    public void QuoteRoundsUpPartialDayAndSeparatesSecurity()
    {
        var start = RentalClock.VietnamNow.Date.AddDays(7).AddHours(10);
        var quote = new QuoteService(Options.Create(new RentalPolicyOptions { DepositPercent = 30, DeliveryFee = 100, CommissionPercent = 10 })).Calculate(new Car { PricePerDay = 1000, SecurityDeposit = 5000 }, start, start.AddHours(25), "Delivery");
        Assert.Equal(2, quote.RentalDays);
        Assert.Equal(2100, quote.TotalPrice);
        Assert.Equal(630, quote.DepositRequired);
        Assert.Equal(5000, quote.SecurityDepositRequired);
        Assert.Equal(200, quote.CommissionAmount);
    }
    [Fact]
    public void FingerprintChangesWhenSecurityOrPolicyChanges()
    {
        var q = new QuoteDto { TotalPrice = 1000, SecurityDepositRequired = 500 };
        var first = QuoteFingerprint.Calculate(q);
        q.SecurityDepositRequired = 1000;
        Assert.NotEqual(first, QuoteFingerprint.Calculate(q));
    }

    [Fact]
    public async Task ShortReceiptDoesNotPretendDepositIsComplete()
    {
        var b = Trip();
        b.HoldExpiresAt = DateTime.UtcNow.AddMinutes(5);
        b.Transactions.Add(new()
        {
            Id = 7,
            Amount = 300,
            ExpectedAmount = 300,
            Status = "PendingConfirmation"
        });
        await new BookingTransactionService(Repository(b).Object).ReviewAsync(1, 7, 9, new()
        {
            Approve = true,
            ActualAmount = 200,
            BankReference = "SHORT"
        });
        Assert.Equal("AwaitingDeposit", b.Status);
        Assert.Equal(200, BookingBalance.RentalPaid(b));
        Assert.Null(b.HoldExpiresAt);
        Assert.Null(b.Contract);
    }
    [Fact]
    public async Task OverpaymentCreatesRefundAndNeverIncreasesRentalRevenue()
    {
        var b = Trip();
        b.Transactions.Add(new()
        {
            Id = 7,
            Amount = 1000,
            Status = "PendingConfirmation"
        });
        await new BookingTransactionService(Repository(b).Object).ReviewAsync(1, 7, 9, new()
        {
            Approve = true,
            ActualAmount = 1200,
            BankReference = "OVER"
        });
        Assert.Equal(1000, BookingBalance.RentalPaid(b));
        Assert.Equal(200, b.Transactions.Single(t => t.Kind == "Overpayment").Amount);
        var refund = b.Transactions.Single(t => t.Kind == "RefundOverpayment");
        Assert.Equal(200, refund.Amount);
        Assert.Equal("PendingRefund", refund.Status);
    }
    [Fact]
    public async Task RefundRequiresCorrectOwnerToUpdateAccount()
    {
        var b = Trip();
        await Assert.ThrowsAsync<BusinessRuleException>(() => new CancellationService(Repository(b).Object).SetRefundAccountAsync(1, 3, new() { BankName = "Test", Account = "123456", Holder = "Host" }));
    }
    [Fact]
    public async Task ReviewRequiresCompletedRentalBySameCustomer()
    {
        var b = Trip();
        b.Status = "Completed";
        await Assert.ThrowsAsync<BusinessRuleException>(() => new ReviewService(Mock.Of<IReviewRepository>(), Repository(b).Object).CreateAsync(1, 3, new() { Rating = 5, Comment = "Fake" }));
    }
    [Fact]
    public void ChangedVehicleIdentityInvalidatesQuoteFingerprint()
    {
        var quote = new QuoteDto { CarName = "Toyota Vios", LicensePlate = "A", TotalPrice = 1000 };
        var first = QuoteFingerprint.Calculate(quote);
        quote.LicensePlate = "B";
        Assert.NotEqual(first, QuoteFingerprint.Calculate(quote));
    }

    [Fact]
    public async Task EarlyReturnRefundRequiresCustomerAcceptanceBeforeChangingMoney()
    {
        var b = Trip();
        b.Status = "Completed";
        b.Transactions.Add(new()
        {
            Amount = 1000,
            Status = "Paid"
        });
        b.EarlyReturnRefunds.Add(new()
        {
            Amount = 200,
            ProposedByUserId = 3
        });
        var service = new EarlyReturnRefundService(Repository(b).Object);
        await service.DecideAsync(1, 2, true);
        Assert.Equal(800, b.TotalPrice);
        Assert.Equal(80, b.CommissionAmount);
        Assert.Equal("Approved", b.EarlyReturnRefunds.Single().Status);
        Assert.Equal(200, b.Transactions.Single(t => t.Kind == "RefundRental").Amount);
    }
    [Fact]
    public async Task CustomerCanRejectEarlyReturnSettlementWithoutChangingBalance()
    {
        var b = Trip();
        b.EarlyReturnRefunds.Add(new()
        {
            Amount = 200
        });
        await new EarlyReturnRefundService(Repository(b).Object).DecideAsync(1, 2, false);
        Assert.Equal(1000, b.TotalPrice);
        Assert.Empty(b.Transactions);
        Assert.Equal("Rejected", b.EarlyReturnRefunds.Single().Status);
    }
    [Fact]
    public async Task HostCannotAcceptEarlyReturnRefundOnCustomersBehalf()
    {
        var b = Trip();
        b.EarlyReturnRefunds.Add(new()
        {
            Amount = 200
        });
        await Assert.ThrowsAsync<BusinessRuleException>(() => new EarlyReturnRefundService(Repository(b).Object).DecideAsync(1, 3, true));
    }
    [Fact]
    public async Task CannotSettleWhileEarlyReturnOfferIsPending()
    {
        var b = Trip();
        b.Status = "Completed";
        b.EarlyReturnRefunds.Add(new()
        {
            Amount = 200
        });
        b.Transactions.Add(new()
        {
            Amount = 1000,
            Status = "Paid"
        });
        await Assert.ThrowsAsync<BusinessRuleException>(() => new HostPayoutService(Repository(b).Object).CreateAsync(1, 9));
    }
    [Fact]
    public async Task NoShowReportDoesNotAutomaticallyCancelOrConfiscateMoney()
    {
        var b = Trip();
        b.Status = "Confirmed";
        b.StartDate = RentalClock.VietnamNow.AddHours(-2);
        await new CancellationService(Repository(b).Object).ReportNoShowAsync(1, 3, new()
        {
            Reason = "Đã liên hệ khách"
        });
        Assert.Equal("Confirmed", b.Status);
        Assert.Equal("NoShow", b.CancellationRequests.Single().Category);
        Assert.Equal("Pending", b.CancellationRequests.Single().Status);
    }
    [Fact]
    public async Task HostCannotReportNoShowBeforeGracePeriod()
    {
        var b = Trip();
        b.Status = "Confirmed";
        b.StartDate = RentalClock.VietnamNow.AddHours(1);
        await Assert.ThrowsAsync<BusinessRuleException>(() => new CancellationService(Repository(b).Object).ReportNoShowAsync(1, 3, new() { Reason = "No show" }));
    }
    [Fact]
    public async Task ApprovedNoShowUsesOriginalAgreedPolicy()
    {
        var b = Trip();
        b.Status = "Confirmed";
        b.QuoteSnapshot = System.Text.Json.JsonSerializer.Serialize(new QuoteDto { NoShowFeePercent = 20 });
        b.Transactions.Add(new()
        {
            Amount = 300,
            Status = "Paid"
        });
        b.CancellationRequests.Add(new()
        {
            RequestedByUserId = 3,
            Category = "NoShow"
        });
        await new CancellationService(Repository(b).Object).ReviewAsync(1, 9, new()
        {
            Approve = true
        });
        Assert.Equal(60, b.CancellationRequests.Single().Fee);
        Assert.Equal(240, b.Transactions.Single(t => t.Kind == "RefundRental").Amount);
    }
    [Fact]
    public async Task ExpiredHoldCannotAcceptCustomerTransferReport()
    {
        var b = Trip();
        b.HoldExpiresAt = DateTime.UtcNow.AddMinutes(-1);
        b.Transactions.Add(new()
        {
            Id = 7,
            Amount = 300
        });
        await Assert.ThrowsAsync<BusinessRuleException>(() => new BookingTransactionService(Repository(b).Object).MarkTransferredAsync(1, 7, 2));
    }
    // Khách thuê không được thấy hoa hồng và các bước sàn chi tiền cho chủ xe; chủ xe vẫn thấy đủ.
    [Fact]
    public async Task CustomerTripDetailsHideHostPayoutEventsAndCommission()
    {
        var b = Trip();
        b.Events.Add(new BookingEvent { Id = 1, Action = "Created", Description = "Đặt xe" });
        b.Events.Add(new BookingEvent { Id = 2, Action = "PayoutCreated", Description = "Quyết toán chủ xe, hoa hồng sàn 100 VND" });
        b.Events.Add(new BookingEvent { Id = 3, Action = "PayoutPaid", Description = "Đã chuyển 900 VND cho chủ xe" });
        b.Events.Add(new BookingEvent { Id = 4, Action = "HandoverRevision", Description = "{\"Odometer\":1}" });
        var service = new RentalBookingService(Repository(b).Object, Options.Create(new RentalPolicyOptions()));

        using var customer = System.Text.Json.JsonDocument.Parse(System.Text.Json.JsonSerializer.Serialize(await service.DetailsAsync(1, 2, false)));
        var trip = customer.RootElement.GetProperty("booking");
        var actions = trip.GetProperty("timeline").EnumerateArray().Select(e => e.GetProperty("Action").GetString()).ToList();
        Assert.Equal(new[] { "Created", "HandoverRevision" }, actions);
        Assert.Equal(System.Text.Json.JsonValueKind.Null, trip.GetProperty("commissionAmount").ValueKind);
        Assert.DoesNotContain("Odometer", trip.GetProperty("timeline")[1].GetProperty("Description").GetString());

        using var host = System.Text.Json.JsonDocument.Parse(System.Text.Json.JsonSerializer.Serialize(await service.DetailsAsync(1, 3, false)));
        var hostTrip = host.RootElement.GetProperty("booking");
        Assert.Equal(4, hostTrip.GetProperty("timeline").GetArrayLength());
        Assert.Equal(100, hostTrip.GetProperty("commissionAmount").GetDecimal());
    }
}