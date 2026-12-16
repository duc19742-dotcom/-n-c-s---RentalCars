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
}
