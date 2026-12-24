using System.Text.Json;
using Microsoft.Extensions.Options;
using Moq;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Options;
using RentalCars.Api.Repositories;
using RentalCars.Api.Services;
namespace RentalCars.Tests;

// Giá theo giờ/ngày lễ/km, phí trả trễ, phí hủy và nội dung tin nhắn.
public class RentalPolicyTests
{
    private static readonly QuoteService Quotes = new(Options.Create(new RentalPolicyOptions()));
    // 9 giờ sáng thứ Hai, cách hôm nay ít nhất hai tuần.
    private static DateTime Monday()
    {
        var day = RentalClock.VietnamNow.Date.AddDays(14);
        while (day.DayOfWeek != DayOfWeek.Monday || Enumerable.Range(0, 5).Any(i => HolidayCalendar.NameOf(day.AddDays(i)) != null))
            day = day.AddDays(1);
        return day.AddHours(9);
    }
    private static Car Car(Action<Car>? change = null)
    {
        var car = new Car { Id = 5, Brand = "Toyota", Model = "Vios", PricePerDay = 700_000, WeekendPrice = 900_000, LicensePlate = "30A-123.45" };
        change?.Invoke(car);
        return car;
    }

    [Fact]
    public void ExtraHoursAreChargedByHourThenRoundUpToADay()
    {
        var start = Monday();
        var threeHours = Quotes.Calculate(Car(), start, start.AddDays(2).AddHours(3), "AtLocation");
        Assert.Equal(2, threeHours.RentalDays);
        Assert.Equal(3, threeHours.ExtraHours);
        Assert.Equal(2 * 700_000 + 3 * 70_000, threeHours.TotalPrice);
        var sixHours = Quotes.Calculate(Car(), start, start.AddDays(2).AddHours(6), "AtLocation");
        Assert.Equal(3, sixHours.RentalDays);
        Assert.Equal(0, sixHours.ExtraHours);
        Assert.Equal(3 * 700_000, sixHours.TotalPrice);
    }
    [Fact]
    public void ShortRentalCostsOneDayButExtensionMayCostOnlyHours()
    {
        var start = Monday();
        Assert.Equal(700_000, Quotes.Calculate(Car(), start, start.AddHours(4), "AtLocation").TotalPrice);
        Assert.Equal(2 * 70_000, Quotes.Calculate(Car(), start, start.AddHours(2), "AtLocation", extension: true).TotalPrice);
    }
    [Fact]
    public void HolidayPriceAppliesOnlyToHolidays()
    {
        var year = RentalClock.VietnamNow.Year + 1;
        var tet = HolidayCalendar.Tet(year);
        var car = Car(c => { c.HolidayPrice = 1_500_000; c.WeekendPrice = null; });
        var quote = new QuoteService(Options.Create(new RentalPolicyOptions { MaxRentalDays = 400 })).Calculate(car, tet.AddDays(3).AddHours(9), tet.AddDays(6).AddHours(9), "AtLocation");
        // Mùng 4 và mùng 5 là ngày lễ, mùng 6 trở lại giá thường.
        Assert.Equal([1_500_000m, 1_500_000m, 700_000m], quote.DailyPrices);
        Assert.Equal("Tết Nguyên đán", quote.DayKinds[0]);
    }
    [Theory]
    [InlineData(2026, 2, 17)]
    [InlineData(2027, 2, 6)]
    [InlineData(2028, 1, 26)]
    public void TetIsOnTheVietnameseCalendarDate(int year, int month, int day) => Assert.Equal(new DateTime(year, month, day), HolidayCalendar.Tet(year));

    [Fact]
    public void DeliveryIsPricedByDistanceAndLimited()
    {
        var start = Monday();
        var car = Car(c => { c.Latitude = 21.0285; c.Longitude = 105.8542; });
        // Khoảng 5 km đường chim bay về phía bắc.
        var quote = Quotes.Calculate(car, start, start.AddDays(1), "Delivery", 21.0285 + 5000 / 111_320d, 105.8542);
        Assert.InRange(quote.DeliveryKm!.Value, 6.3m, 6.7m);
        Assert.Equal(decimal.Ceiling(quote.DeliveryKm.Value * 15_000 / 1000) * 1000, quote.DeliveryFee);
        Assert.Throws<BusinessRuleException>(() => Quotes.Calculate(car, start, start.AddDays(1), "Delivery", 21.4, 105.8542));
        Assert.Throws<BusinessRuleException>(() => Quotes.Calculate(car, start, start.AddDays(1), "Delivery"));
        Assert.Throws<BusinessRuleException>(() => Quotes.Calculate(Car(c => c.DeliveryEnabled = false), start, start.AddDays(1), "Delivery"));
        // Rất gần vẫn thu phí tối thiểu.
        Assert.Equal(50_000, Quotes.Calculate(car, start, start.AddDays(1), "Delivery", 21.0290, 105.8542).DeliveryFee);
    }
    [Theory]
    [InlineData(30, 0, 0, 0)]        // trong thời gian ân hạn
    [InlineData(31, 0, 1, 70_000)]
    [InlineData(150, 0, 3, 210_000)]
    [InlineData(301, 1, 0, 700_000)] // quá 5 giờ thành trọn ngày
    [InlineData(1500, 1, 1, 770_000)]
    public void LateReturnFeeFollowsTheHourlyRule(int minutesLate, int days, int hours, int amount)
    {
        var due = new DateTime(2026, 12, 20, 9, 0, 0);
        var charge = OvertimeRule.Late(due, due.AddMinutes(minutesLate), 70_000, 700_000, 30, 5);
        Assert.Equal(new OvertimeRule.Charge(days, hours, amount), charge);
    }

    private static Booking PaidTrip(double hoursToStart, double paidMinutesAgo, decimal paid = 300)
    {
        var quote = new QuoteDto { FreeCancelMinutes = 60, NoShowFeePercent = 100, CancelTiers = new RentalPolicyOptions().EffectiveCancelTiers() };
        return new Booking
        {
            Id = 1,
            UserId = 2,
            HostUserId = 3,
            Status = "Confirmed",
            QuoteSnapshot = JsonSerializer.Serialize(quote),
            TotalPrice = 1000,
            RentalSubtotal = 1000,
            DepositRequired = 300,
            CommissionPercent = 10,
            StartDate = RentalClock.VietnamNow.AddHours(hoursToStart),
            EndDate = RentalClock.VietnamNow.AddHours(hoursToStart + 48),
            User = new() { FullName = "Trần Thị Lan" },
            Car = new() { Brand = "Toyota", Model = "Vios" },
            Transactions = [new() { Id = 7, Kind = "Rental", Status = "Paid", Amount = paid, ConfirmedAt = DateTime.UtcNow.AddMinutes(-paidMinutesAgo) }]
        };
    }
    private static Mock<IRentalRepository> Repository(Booking booking)
    {
        var repo = new Mock<IRentalRepository>();
        repo.Setup(r => r.ChangeAsync(It.IsAny<int>(), It.IsAny<Func<Booking, Task<bool>>>())).Returns((int id, Func<Booking, Task<bool>> mutate) => mutate(booking));
        repo.Setup(r => r.GetAsync(booking.Id)).ReturnsAsync(booking);
        repo.Setup(r => r.HostAsync(3)).ReturnsAsync(new HostProfile { UserId = 3, Status = "Approved" });
        return repo;
    }

    [Theory]
    [InlineData(240, 600, 300, 30, 270)]   // còn 10 ngày: giữ 10% tiền giữ chỗ
    [InlineData(72, 600, 300, 150, 150)]   // còn 3 ngày: giữ 50%
    [InlineData(10, 600, 300, 300, 0)]     // còn 10 giờ: mất tiền giữ chỗ
    [InlineData(10, 30, 300, 0, 300)]      // vừa thanh toán 30 phút: hoàn đủ
    [InlineData(10, 600, 1000, 300, 700)]  // trả 100%: phí vẫn chỉ tính trên tiền giữ chỗ
    public async Task CustomerCancellationIsSettledImmediately(double hoursToStart, double paidMinutesAgo, int paid, int fee, int refund)
    {
        var b = PaidTrip(hoursToStart, paidMinutesAgo, paid);
        var repo = Repository(b);
        await new CancellationService(repo.Object).RequestAsync(1, 2, false, new() { Reason = "Đổi kế hoạch" });
        Assert.Equal("Cancelled", b.Status);
        var request = Assert.Single(b.CancellationRequests);
        Assert.True(request.AutoApproved);
        Assert.Equal(fee, request.Fee);
        Assert.Equal(refund, request.RefundAmount);
        Assert.Equal(refund, b.Transactions.Where(t => t.Kind == "RefundRental" && t.Status == "PendingRefund").Sum(t => t.Amount));
        repo.Verify(r => r.NotifyHost(b, It.IsAny<string>()), Times.Once);
        repo.Verify(r => r.Notify(b, It.IsAny<string>()), Times.Once);
    }
    [Fact]
    public async Task KeptCancellationFeeIsPaidOutToHostMinusCommission()
    {
        var b = PaidTrip(10, 600);
        var repo = Repository(b);
        await new CancellationService(repo.Object).RequestAsync(1, 2, false, new() { Reason = "Đổi kế hoạch" });
        repo.Verify(r => r.AddPayout(It.Is<HostPayout>(p => p.Amount == 270 && p.Commission == 30)), Times.Once);
    }
    [Fact]
    public async Task HostCancellationRefundsEverything()
    {
        var b = PaidTrip(5, 600);
        await new CancellationService(Repository(b).Object).RequestAsync(1, 3, false, new() { Reason = "Xe hỏng" });
        Assert.Equal(300, Assert.Single(b.CancellationRequests).RefundAmount);
    }
    [Fact]
    public async Task CancellationWaitsForStaffWhenATransferIsUnreconciled()
    {
        var b = PaidTrip(240, 600);
        b.Transactions.Add(new() { Id = 8, Kind = "Rental", Status = "PendingConfirmation", Amount = 700 });
        var repo = Repository(b);
        await new CancellationService(repo.Object).RequestAsync(1, 2, false, new() { Reason = "Đổi kế hoạch" });
        Assert.Equal("Confirmed", b.Status);
        Assert.Equal("Pending", Assert.Single(b.CancellationRequests).Status);
        repo.Verify(r => r.NotifyStaff(b, It.IsAny<string>(), It.IsAny<string>(), false), Times.Once);
    }
    [Fact]
    public async Task PreviewMatchesTheRealCancellation()
    {
        var b = PaidTrip(72, 600);
        var service = new CancellationService(Repository(b).Object);
        var preview = JsonSerializer.SerializeToElement(await service.PreviewAsync(1, 2, false));
        Assert.True(preview.GetProperty("allowed").GetBoolean());
        await service.RequestAsync(1, 2, false, new() { Reason = "Đổi kế hoạch" });
        Assert.Equal(preview.GetProperty("Refund").GetDecimal(), b.CancellationRequests.Single().RefundAmount);
        await Assert.ThrowsAsync<BusinessRuleException>(() => service.PreviewAsync(1, 99, false));
    }

    [Theory]
    [InlineData("Gọi em số 0912 345 678 nhé", "Gọi em số [ẩn số điện thoại] nhé")]
    [InlineData("+84912345678", "[ẩn số điện thoại]")]
    [InlineData("mail minh.tran@gmail.com", "mail [ẩn email]")]
    [InlineData("Xe 2 chỗ giá 700.000 ngày 25/12/2026 lúc 09:00", "Xe 2 chỗ giá 700.000 ngày 25/12/2026 lúc 09:00")]
    public void ContactsAreHiddenBeforeConfirmation(string text, string expected) => Assert.Equal(expected, BookingMessageService.HideContacts(text));

    [Fact]
    public async Task MessagesHideContactsOnlyUntilTheBookingIsConfirmed()
    {
        var b = PaidTrip(72, 600);
        var saved = new List<BookingMessage>();
        var messages = new Mock<IBookingMessageRepository>();
        messages.Setup(m => m.AddAsync(It.IsAny<BookingMessage>())).Callback<BookingMessage>(saved.Add).Returns(Task.CompletedTask);
        var notifier = new Mock<INotifier>();
        var service = new BookingMessageService(messages.Object, Repository(b).Object, notifier.Object);
        await service.SendAsync(1, 2, false, "Số em 0912345678");
        b.Status = "AwaitingDeposit";
        await service.SendAsync(1, 3, false, "Số anh 0987654321");
        Assert.Equal(["Số em 0912345678", "Số anh [ẩn số điện thoại]"], saved.Select(m => m.Body));
        notifier.Verify(n => n.ToUser(3, It.IsAny<string>(), 1, It.IsAny<string>(), true), Times.Once);
        notifier.Verify(n => n.ToUser(2, It.IsAny<string>(), 1, It.IsAny<string>(), true), Times.Once);
        await Assert.ThrowsAsync<BusinessRuleException>(() => service.SendAsync(1, 99, false, "Người lạ"));
        b.Status = "Cancelled";
        await Assert.ThrowsAsync<BusinessRuleException>(() => service.SendAsync(1, 2, false, "Còn đó không"));
    }

    [Fact]
    public void PublicAreaNeverShowsTheStreet()
    {
        Assert.Equal("Hoàn Kiếm, Hà Nội", GeoArea.Area("12 Hàng Bài, Hoàn Kiếm, Hà Nội", "Hà Nội"));
        Assert.Equal("Hà Nội", GeoArea.Area("12 Hàng Bài", "Hà Nội"));
        var point = GeoArea.Approximate(5, 21.0285, 105.8542)!.Value;
        Assert.InRange(GeoMath.DistanceMeters(21.0285, 105.8542, point.Lat, point.Lng), 200, 700);
        Assert.Equal(point, GeoArea.Approximate(5, 21.0285, 105.8542));
        Assert.Equal("Lan T.", ReviewService.ShortName("Trần Thị Lan"));
    }
}
