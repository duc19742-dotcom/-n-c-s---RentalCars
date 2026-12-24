using Microsoft.AspNetCore.Hosting;
using Moq;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
using RentalCars.Api.Services;

namespace RentalCars.Tests;

// Chủ xe sửa xe đang hiển thị: đổi giá thì xe vẫn mở thuê, đổi nội dung thì sàn duyệt lại.
public class HostListingTests
{
    private readonly Mock<IHostRepository> repository = new();
    private readonly Mock<INotifier> notifier = new();
    private readonly Car car = new()
    {
        Id = 3, OwnerUserId = 1, ListingStatus = "Approved", Status = "Available", Brand = "Toyota", Model = "Vios", LicensePlate = "30A-123.45", PricePerDay = 700000,
        City = "Hà Nội", RentalLocation = "Cầu Giấy", Seats = 5, Year = 2022, Transmission = "Automatic", FuelType = "Petrol", Description = "Dòng 1\nDòng 2",
        Images = [new CarImage { ImageUrl = "/media/cars/vios-1.jpg", IsCover = true }], InspectionExpiresOn = DateTime.Today.AddYears(1), InsuranceExpiresOn = DateTime.Today.AddYears(1)
    };

    private HostService Service()
    {
        repository.Setup(r => r.GetAsync(1)).ReturnsAsync(new HostProfile { UserId = 1, Status = "Approved" });
        repository.Setup(r => r.CarAsync(3)).ReturnsAsync(car);
        var documents = new PrivateDocumentValidator(Mock.Of<IWebHostEnvironment>(e => e.ContentRootPath == Path.GetTempPath()));
        return new HostService(repository.Object, documents, Mock.Of<ISupportRepository>(), Mock.Of<IFraudDetectionService>(), notifier.Object);
    }
    private static HostCarDto Form() => new()
    {
        Brand = "Toyota", Model = "Vios", LicensePlate = "30a-123.45 ", PricePerDay = 750000, Status = "Available", City = "Hà Nội", RentalLocation = "Cầu Giấy", Seats = 5, Year = 2022,
        Transmission = "Automatic", FuelType = "Petrol", Description = "Dòng 1\r\nDòng 2", ImageUrls = ["/media/cars/vios-1.jpg"], DepositMethod = "None", InspectionExpiresOn = DateTime.Today.AddYears(1), InsuranceExpiresOn = DateTime.Today.AddYears(1)
    };

    [Fact]
    public async Task ChangingOnlyThePriceKeepsTheCarOnline()
    {
        var saved = await Service().SaveCarAsync(1, 3, Form());
        Assert.Equal("Approved", saved.ListingStatus);
        Assert.Equal(750000, saved.PricePerDay);
        Assert.Single(saved.Images);
        repository.Verify(r => r.SaveCarAsync(car, 1), Times.Once);
        notifier.VerifyNoOtherCalls();
    }
    [Fact]
    public async Task ChangingPhotosNeedsDocumentsForANewReview()
    {
        var form = Form();
        form.ImageUrls = ["/media/cars/vios-2.jpg"];
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().SaveCarAsync(1, 3, form));
        Assert.Equal("Approved", car.ListingStatus);
        repository.Verify(r => r.SaveCarAsync(It.IsAny<Car>(), It.IsAny<int?>()), Times.Never);
    }
    [Fact]
    public async Task HostCannotEditSomeoneElsesCar()
    {
        car.OwnerUserId = 2;
        await Assert.ThrowsAsync<BusinessRuleException>(() => Service().SaveCarAsync(1, 3, Form()));
        Assert.Equal(700000, car.PricePerDay);
    }
    [Fact]
    public async Task HidingNeedsAReasonAndReopeningOnlyWorksOnHiddenCars()
    {
        var service = Service();
        await Assert.ThrowsAsync<BusinessRuleException>(() => service.SuspendCarAsync(3, 9, true, " "));
        await Assert.ThrowsAsync<BusinessRuleException>(() => service.SuspendCarAsync(3, 9, false, "Mở lại"));
        await service.SuspendCarAsync(3, 9, true, "Ảnh không đúng xe");
        Assert.Equal("Suspended", car.ListingStatus);
        await service.SuspendCarAsync(3, 9, false, "Đã sửa");
        Assert.Equal("Approved", car.ListingStatus);
    }
    [Fact]
    public async Task CarWithoutPapersCannotBeApproved()
    {
        car.ListingStatus = "Pending";
        car.RegistrationDocumentUrl = car.InspectionDocumentUrl = "/api/uploads/license/1/a.jpg";
        var service = Service();
        await Assert.ThrowsAsync<BusinessRuleException>(() => service.ReviewCarAsync(3, 9, new ReviewHostDto { Approve = true }));
        Assert.Equal("Pending", car.ListingStatus);
        car.InsuranceDocumentUrl = "/api/uploads/license/1/b.jpg";
        await service.ReviewCarAsync(3, 9, new ReviewHostDto { Approve = true });
        Assert.Equal("Approved", car.ListingStatus);
    }
}
