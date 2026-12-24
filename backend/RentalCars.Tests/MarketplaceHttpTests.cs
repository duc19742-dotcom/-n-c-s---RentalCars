using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection.Extensions;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
using RentalCars.Api.Services;
namespace RentalCars.Tests;

public class MarketplaceHttpTests : IAsyncLifetime
{
    private readonly WebApplicationFactory<Program> factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
    {
        builder.UseEnvironment("Testing");
        builder.ConfigureAppConfiguration((context, configuration) => configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Key"] = "TEST_ONLY_KEY_64_CHARACTERS_ABCDEFGHIJKLMNOPQRSTUVWXYZ_0123456789",
            ["Jwt:Issuer"] = "Tests",
            ["Jwt:Audience"] = "Tests"
        }));
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.AddDbContext<AppDbContext>(options => options.UseInMemoryDatabase("http-marketplace-tests"));
        });
    });
    private HttpClient client = null!;
    public async Task InitializeAsync()
    {
        client = factory.CreateClient(new WebApplicationFactoryClientOptions { BaseAddress = new Uri("https://localhost") });
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.EnsureDeletedAsync();
        db.Users.AddRange(new User { Id = 1, FullName = "Host", Email = "host@test.local" }, new User { Id = 2, FullName = "Guest", Email = "guest@test.local" });
        db.Cars.AddRange(new Car { Id = 1, OwnerUserId = 1, ListingStatus = "Pending", Brand = "Draft", Model = "Car" }, new Car { Id = 2, ListingStatus = "Pending", Brand = "Legacy", Model = "Draft" });
        await db.SaveChangesAsync();
    }
    public async Task DisposeAsync()
    {
        client.Dispose();
        await factory.DisposeAsync();
    }
    private async Task LoginAs(int id)
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var user = await db.Users.FindAsync(id);
        var token = scope.ServiceProvider.GetRequiredService<ITokenService>().CreateToken(user!);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }
    [Fact]
    public async Task RootIsPublicHomepage()
    {
        var html = await client.GetStringAsync("/");
        Assert.Contains("role=\"search\"", html);
        Assert.DoesNotContain("id=\"loginForm\"", html);
    }
    [Fact]
    public async Task GuestCannotReadHostModerationQueue()
    {
        await LoginAs(2);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/hosts/pending")).StatusCode);
    }
    [Fact]
    public async Task HostCannotRecordPayoutToThemselves()
    {
        await LoginAs(1);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync("/api/host-payouts/1/paid", new
        {
            bankReference = "x"
        })).StatusCode);
    }
    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    public async Task AnonymousCannotSeeDraftCar(int id)
    {
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync($"/api/cars/{id}")).StatusCode);
    }
    [Fact]
    public async Task CustomerCannotReadAnotherUsersPrivateFiles()
    {
        await LoginAs(2);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/uploads/license/1/secret.png")).StatusCode);
    }
    [Fact]
    public async Task CustomerCannotReadAnotherHostsCarDocuments()
    {
        await LoginAs(2);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync("/api/hosts/cars/1/documents")).StatusCode);
    }
    [Fact]
    public async Task OwnerCanReadTheirDraftCar()
    {
        await LoginAs(1);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/cars/1")).StatusCode);
    }
    [Fact]
    public async Task SessionIsRevokedWhenTokenVersionChanges()
    {
        await LoginAs(2);
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            (await db.Users.FindAsync(2))!.TokenVersion++;
            await db.SaveChangesAsync();
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/hosts/me")).StatusCode);
    }

    [Fact]
    public async Task PublicHostProfileNeverIncludesBankOrIdentityDocuments()
    {
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.HostProfiles.Add(new HostProfile { UserId = 1, DisplayName = "Public Host", Status = "Approved", BankAccount = "PRIVATE-ACCOUNT", IdentityDocumentUrl = "PRIVATE-DOCUMENT" });
            await db.SaveChangesAsync();
        }
        var response = await client.GetAsync("/api/hosts/1/public");
        var json = await response.Content.ReadAsStringAsync();
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Contains("Public Host", json);
        Assert.DoesNotContain("PRIVATE-ACCOUNT", json);
        Assert.DoesNotContain("PRIVATE-DOCUMENT", json);
        Assert.DoesNotContain("bankAccount", json);
    }
    [Fact]
    public async Task PublicSearchDoesNotListDraftInventory()
    {
        var response = await client.GetAsync("/api/car-search");
        response.EnsureSuccessStatusCode();
        using var json = System.Text.Json.JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(0, json.RootElement.GetProperty("total").GetInt32());
        Assert.Equal(0, json.RootElement.GetProperty("items").GetArrayLength());
    }

    [Fact]
    public async Task PayoutListNamesTheHostAndShowsWhatWasCollectedInCash()
    {
        await PublishedCar("Completed");
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.HostPayouts.Add(new HostPayout { BookingId = 1, HostUserId = 1, GrossRental = 1400000, Commission = 140000, Amount = 420000, BankAccountSnapshot = """{"BankName":"MB Bank","BankAccount":"00001111","BankAccountHolder":"HOST"}""" });
            await db.SaveChangesAsync();
        }
        await LoginAs(1);
        var row = (await client.GetFromJsonAsync<System.Text.Json.JsonElement>("/api/hosts/payouts"))[0];
        Assert.Equal("Public Host", row.GetProperty("hostName").GetString());
        Assert.Equal("Toyota Vios", row.GetProperty("carName").GetString());
        Assert.Equal("00001111", row.GetProperty("bankAccount").GetString());
        Assert.Equal(840000, row.GetProperty("cashCollected").GetDecimal());
        await LoginAs(2);
        Assert.Equal("[]", await client.GetStringAsync("/api/hosts/payouts"));
    }
    // Xe đang mở thuê với biển số, địa chỉ và ghi chú nội bộ dễ nhận ra khi tìm trong JSON.
    private async Task<int> PublishedCar(string bookingStatus = "")
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        db.HostProfiles.Add(new HostProfile { UserId = 1, DisplayName = "Public Host", PhoneNumber = "0911222333", Status = "Approved" });
        db.Cars.Add(new Car { Id = 3, OwnerUserId = 1, ListingStatus = "Approved", Status = "Available", Brand = "Toyota", Model = "Vios", City = "Hà Nội", PricePerDay = 700000, LicensePlate = "SECRET-PLATE", RentalLocation = "99 Secret Street, Cầu Giấy, Hà Nội", RegistrationDocumentUrl = "PRIVATE-DOCUMENT", InspectionExpiresOn = DateTime.UtcNow.AddYears(1), InsuranceExpiresOn = DateTime.UtcNow.AddYears(1) });
        if (bookingStatus != "")
            db.Bookings.Add(new Booking { Id = 1, UserId = 2, HostUserId = 1, CarId = 3, Status = bookingStatus, StartDate = RentalClock.VietnamNow.AddDays(3), EndDate = RentalClock.VietnamNow.AddDays(5), TotalPrice = 1400000, CommissionAmount = 140000, CommissionPercent = 10, QuoteSnapshot = """{"LicensePlate":"SECRET-PLATE","PickupLocation":"99 Secret Street, Cầu Giấy, Hà Nội","CommissionAmount":140000,"CommissionPercent":10}""" });
        await db.SaveChangesAsync();
        return 3;
    }
    [Theory]
    [InlineData("/api/car-search")]
    [InlineData("/api/cars/3")]
    [InlineData("/api/car-search/quote")]
    [InlineData("/api/public-settings")]
    public async Task PublicResponsesNeverLeakPlateAddressOrCommission(string url)
    {
        await PublishedCar();
        var start = RentalClock.VietnamNow.Date.AddDays(3).AddHours(9);
        var response = url.EndsWith("quote") ? await client.PostAsJsonAsync(url, new { carId = 3, startDate = start.ToString("s"), endDate = start.AddDays(2).ToString("s"), pickupMethod = "AtLocation" }) : await client.GetAsync(url);
        var json = await response.Content.ReadAsStringAsync();
        Assert.True(response.IsSuccessStatusCode, json);
        Assert.DoesNotContain("SECRET-PLATE", json);
        Assert.DoesNotContain("Secret Street", json);
        Assert.DoesNotContain("PRIVATE-DOCUMENT", json);
        Assert.DoesNotContain("commission", json, StringComparison.OrdinalIgnoreCase);
    }
    [Theory]
    [InlineData("AwaitingDeposit", false)]
    [InlineData("Confirmed", true)]
    public async Task CustomerSeesHostContactAndPlateOnlyAfterConfirmation(string status, bool visible)
    {
        await PublishedCar(status);
        await LoginAs(2);
        var response = await client.GetAsync("/api/rental-bookings/1");
        var json = System.Text.RegularExpressions.Regex.Unescape(await response.Content.ReadAsStringAsync());
        Assert.True(response.IsSuccessStatusCode, json);
        Assert.Equal(visible, json.Contains("SECRET-PLATE"));
        Assert.Equal(visible, json.Contains("Secret Street"));
        Assert.Equal(visible, json.Contains("0911222333"));
        Assert.Contains("\"commissionAmount\":null", json);
        Assert.DoesNotContain("140000,", json.Replace("1400000", ""));
    }
    [Fact]
    public async Task ChatReachesTheOtherPartyWithUnreadCountAndNotification()
    {
        await PublishedCar("Confirmed");
        await LoginAs(2);
        (await client.PostAsJsonAsync("/api/rental-bookings/1/messages", new { body = "Em đến lúc 9 giờ nhé" })).EnsureSuccessStatusCode();
        (await client.PostAsJsonAsync("/api/rental-bookings/1/messages", new { body = "Có ghế trẻ em không ạ?" })).EnsureSuccessStatusCode();
        await LoginAs(1);
        Assert.Contains("\"unreadMessages\":2", await client.GetStringAsync("/api/rental-bookings?asHost=true"));
        var chat = await client.GetFromJsonAsync<System.Text.Json.JsonElement>("/api/rental-bookings/1/messages");
        Assert.Equal(2, chat.GetProperty("items").GetArrayLength());
        Assert.False(chat.GetProperty("items")[0].GetProperty("mine").GetBoolean());
        Assert.Contains("\"unreadMessages\":0", await client.GetStringAsync("/api/rental-bookings?asHost=true"));
        // Hai tin liền nhau chỉ báo một lần.
        var notices = await client.GetFromJsonAsync<System.Text.Json.JsonElement>("/api/notifications");
        Assert.Equal(1, notices.GetArrayLength());
    }
    [Fact]
    public async Task FavoritesBelongToTheSignedInUser()
    {
        await PublishedCar();
        await LoginAs(2);
        (await client.PutAsync("/api/favorites/3", null)).EnsureSuccessStatusCode();
        (await client.PutAsync("/api/favorites/3", null)).EnsureSuccessStatusCode();
        Assert.Equal("[3]", await client.GetStringAsync("/api/favorites/ids"));
        await LoginAs(1);
        Assert.Equal("[]", await client.GetStringAsync("/api/favorites/ids"));
        await LoginAs(2);
        (await client.DeleteAsync("/api/favorites/3")).EnsureSuccessStatusCode();
        Assert.Equal("[]", await client.GetStringAsync("/api/favorites/ids"));
    }
    [Fact]
    public async Task RefreshKeepsActiveUsersSignedIn()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsync("/api/auth/refresh", null)).StatusCode);
        await LoginAs(2);
        var token = (await client.PostAsJsonAsync("/api/auth/refresh", new { })).EnsureSuccessStatusCode();
        var body = await token.Content.ReadFromJsonAsync<System.Text.Json.JsonElement>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", body.GetProperty("token").GetString());
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/favorites/ids")).StatusCode);
    }
    [Fact]
    public async Task RemovedLegacyEndpointsAreGone()
    {
        await LoginAs(2);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/bookings/my")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/handoverreports")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("/api/payments/by-booking/1")).StatusCode);
    }
}
