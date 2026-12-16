using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Data;
using RentalCars.Api.Models;
using RentalCars.Api.Repositories;
using RentalCars.Api.Services;
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;
using RentalCars.Api.Extensions;


var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true)
    .AddEnvironmentVariables().AddCommandLine(args);

builder.Services.Configure<Microsoft.AspNetCore.Builder.ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedFor | Microsoft.AspNetCore.HttpOverrides.ForwardedHeaders.XForwardedProto;
    // Khai báo proxy thực trong cấu hình; mặc định chỉ loopback được tin cậy.
    foreach (var proxy in builder.Configuration.GetSection("Hosting:KnownProxies").Get<string[]>() ?? [])
        if (System.Net.IPAddress.TryParse(proxy, out var address))
            options.KnownProxies.Add(address);
});
builder.Services.AddControllers();
builder.Services.AddMarketplace(builder.Configuration);
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;
    options.AddPolicy("uploads", context => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    // Điện thoại gửi vị trí theo lô ~15 giây/lần; giới hạn để chặn spam điểm GPS.
    options.AddPolicy("tracking", context => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
        context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
    options.AddPolicy("auth", context => System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
        {
            PermitLimit = 10,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));
});
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
.AddJwtBearer(options =>
{
    options.Events = new JwtBearerEvents
    {
        OnTokenValidated = async context =>
        {
            var id = context.Principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            var version = context.Principal?.FindFirst("token_version")?.Value;
            if (!int.TryParse(id, out var userId) || !int.TryParse(version, out var tokenVersion))
            {
                context.Fail("Phiên đăng nhập không hợp lệ");
                return;
            }
            var db = context.HttpContext.RequestServices.GetRequiredService<AppDbContext>();
            var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
            if (user == null || !user.IsActive || user.TokenVersion != tokenVersion || user.Role != context.Principal?.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value)
                context.Fail("Phiên đăng nhập đã hết hiệu lực");
        }
    };
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = builder.Configuration["Jwt:Issuer"],
        ValidAudience = builder.Configuration["Jwt:Audience"],
        IssuerSigningKey = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(builder.Configuration["Jwt:Key"]!)
        )
    };
});

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddScoped<ICarRepository, CarRepository>();
builder.Services.AddScoped<ICarService, CarService>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<ITokenService, TokenService>();
builder.Services.AddScoped<IBookingService, BookingService>();
builder.Services.AddScoped<IBookingRepository, BookingRepository>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<IAdminUserService, AdminUserService>();
builder.Services.AddScoped<IPasswordResetOtpRepository, PasswordResetOtpRepository>();
builder.Services.AddScoped<IEmailService, EmailService>();
builder.Services.AddScoped<IContractRepository, ContractRepository>();
builder.Services.AddScoped<IContractService, ContractService>();
builder.Services.AddScoped<IHandoverReportRepository, HandoverReportRepository>();
builder.Services.AddScoped<IHandoverReportService, HandoverReportService>();
builder.Services.AddScoped<IReturnReportRepository, ReturnReportRepository>();
builder.Services.AddScoped<IReturnReportService, ReturnReportService>();
builder.Services.AddScoped<IEmployeeService, EmployeeService>();
builder.Services.AddScoped<IPaymentRepository, PaymentRepository>();
builder.Services.AddScoped<IPaymentService, PaymentService>();
builder.Services.AddScoped<IDriverLicenseVerificationRepository, DriverLicenseVerificationRepository>();
builder.Services.AddScoped<IDriverLicenseVerificationService, DriverLicenseVerificationService>();



var app = builder.Build();
if (!app.Environment.IsEnvironment("Testing"))
{
    var jwtKey = builder.Configuration["Jwt:Key"] ?? "";
    if (Encoding.UTF8.GetByteCount(jwtKey) < 32 || jwtKey.Contains("REPLACE", StringComparison.OrdinalIgnoreCase))
        throw new InvalidOperationException("Cần cấu hình Jwt:Key ngẫu nhiên tối thiểu 32 byte, không dùng giá trị mẫu.");
}
if (app.Environment.IsProduction())
{
    var policy = app.Services.GetRequiredService<Microsoft.Extensions.Options.IOptions<RentalCars.Api.Options.RentalPolicyOptions>>().Value;
    var business = app.Services.GetRequiredService<Microsoft.Extensions.Options.IOptions<RentalCars.Api.Options.BusinessOptions>>().Value;
    if (policy.AcceptBookings && (!policy.PoliciesApproved || string.IsNullOrWhiteSpace(business.LegalName) ||
        string.IsNullOrWhiteSpace(business.TaxNote) || string.IsNullOrWhiteSpace(business.Address) || string.IsNullOrWhiteSpace(business.Phone) ||
        string.IsNullOrWhiteSpace(builder.Configuration["BankTransferSettings:AccountNumber"])))
        throw new InvalidOperationException("Chưa hoàn tất danh tính, chính sách và tài khoản thu tiền để mở sàn trong Production");
}

if (!app.Environment.IsEnvironment("Testing"))
    using (var scope = app.Services.CreateScope())
    {
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if ((await context.Database.GetPendingMigrationsAsync()).Any())
            throw new InvalidOperationException("Database chưa cập nhật. Chạy dotnet ef database update trước khi khởi động.");
        await LicenseImageStorage.MigrateLegacyAsync(context, app.Environment);

    }

app.UseForwardedHeaders();
if (!app.Environment.IsDevelopment() && !app.Environment.IsEnvironment("Testing")) app.UseHsts();
app.Use(async (context, next) =>
{
    context.Response.Headers.XContentTypeOptions = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    if (context.Request.Path.StartsWithSegments("/api"))
        context.Response.Headers.CacheControl = "no-store";
    await next(context);
});
app.Use(async (context, next) =>
{
    try
    {
        await next(context);
    }
    catch (BusinessRuleException exception)
    {
        context.Response.StatusCode = 400;
        await context.Response.WriteAsJsonAsync(new
        {
            message = exception.Message
        });
    }
    catch (DbUpdateConcurrencyException)
    {
        context.Response.StatusCode = 409;
        await context.Response.WriteAsJsonAsync(new
        {
            message = "Dữ liệu vừa thay đổi. Vui lòng tải lại và thử lại."
        });
    }
    catch (DbUpdateException exception)
    {
        app.Logger.LogWarning(exception, "Database update rejected");
        context.Response.StatusCode = 409;
        await context.Response.WriteAsJsonAsync(new
        {
            message = "Dữ liệu trùng hoặc đang được sử dụng. Vui lòng kiểm tra lại."
        });
    }
    catch (Exception exception)
    {
        app.Logger.LogError(exception, "Unhandled request error");
        if (context.Response.HasStarted)
            throw;
        context.Response.StatusCode = 500;
        await context.Response.WriteAsJsonAsync(new
        {
            message = "Không thể xử lý yêu cầu. Vui lòng thử lại sau."
        });
    }
});
app.UseHttpsRedirection();

// Trang không tồn tại: trình duyệt mở trang (Accept text/html) thì trả 404.html thân thiện, vẫn giữ mã 404.
// API và tài nguyên tĩnh (ảnh, script) giữ nguyên phản hồi 404 cũ.
app.Use(async (context, next) =>
{
    await next(context);
    if (context.Response.StatusCode != StatusCodes.Status404NotFound || context.Response.HasStarted)
        return;
    if (!HttpMethods.IsGet(context.Request.Method) || context.Request.Path.StartsWithSegments("/api"))
        return;
    if (!context.Request.Headers.Accept.ToString().Contains("text/html", StringComparison.OrdinalIgnoreCase))
        return;
    var page = app.Environment.WebRootFileProvider.GetFileInfo("404.html");
    if (!page.Exists)
        return;
    context.Response.ContentType = "text/html; charset=utf-8";
    context.Response.Headers.CacheControl = "no-cache";
    await context.Response.SendFileAsync(page);
});

app.UseDefaultFiles();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = context =>
{
    if (context.File.Name.EndsWith(".html") || context.File.Name.EndsWith(".js"))
        context.Context.Response.Headers.CacheControl = "no-cache";
}
});

app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapGet("/health/live", () => Results.Ok(new { status = "alive" }));
app.MapGet("/health/ready", async (AppDbContext db) =>
    await db.Database.CanConnectAsync() ? Results.Ok(new
    {
        status = "ready"
    }) : Results.StatusCode(503));
app.MapControllers();

app.Run();

// Cho phép WebApplicationFactory tạo host để kiểm thử phân quyền và hợp đồng HTTP.
public partial class Program
{
}
