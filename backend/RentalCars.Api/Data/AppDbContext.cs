using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Models;

namespace RentalCars.Api.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {

        }
        public DbSet<Car> Cars
        {
            get; set;
        }
        public DbSet<User> Users
        {
            get; set;
        }
        public DbSet<Booking> Bookings
        {
            get; set;
        }
        public DbSet<PasswordResetOtp> PasswordResetOtps
        {
            get; set;
        }
        public DbSet<Contract> Contracts
        {
            get; set;
        }
        public DbSet<HandoverReport> HandoverReports
        {
            get; set;
        }
        public DbSet<ReturnReport> ReturnReports
        {
            get; set;
        }
        public DbSet<Payment> Payments
        {
            get; set;
        }
        public DbSet<DriverLicenseVerification> DriverLicenseVerifications
        {
            get; set;
        }
        public DbSet<CarImage> CarImages
        {
            get; set;
        }
        public DbSet<CarAvailabilityBlock> CarAvailabilityBlocks
        {
            get; set;
        }
        public DbSet<BookingTransaction> BookingTransactions
        {
            get; set;
        }
        public DbSet<CancellationRequest> CancellationRequests
        {
            get; set;
        }
        public DbSet<BookingEvent> BookingEvents
        {
            get; set;
        }
        public DbSet<UserNotification> UserNotifications
        {
            get; set;
        }
        public DbSet<SupportTicket> SupportTickets
        {
            get; set;
        }
        public DbSet<HostProfile> HostProfiles
        {
            get; set;
        }
        public DbSet<HostPayout> HostPayouts
        {
            get; set;
        }
        public DbSet<BookingChangeRequest> BookingChangeRequests
        {
            get; set;
        }
        public DbSet<CarReview> CarReviews
        {
            get; set;
        }
        public DbSet<Promotion> Promotions
        {
            get; set;
        }
        public DbSet<BookingMessage> BookingMessages
        {
            get; set;
        }
        public DbSet<CarFavorite> CarFavorites
        {
            get; set;
        }
        public DbSet<EmailOutbox> EmailOutboxes
        {
            get; set;
        }
        public DbSet<BankMovement> BankMovements
        {
            get; set;
        }
        public DbSet<PlatformAudit> PlatformAudits
        {
            get; set;
        }
        public DbSet<EarlyReturnRefund> EarlyReturnRefunds
        {
            get; set;
        }
        public DbSet<RiskAlert> RiskAlerts
        {
            get; set;
        }
        public DbSet<DocumentFingerprint> DocumentFingerprints
        {
            get; set;
        }
        public DbSet<TrackingSession> TrackingSessions
        {
            get; set;
        }
        public DbSet<TrackingPoint> TrackingPoints
        {
            get; set;
        }
        public DbSet<TrackingAlert> TrackingAlerts
        {
            get; set;
        }
        public DbSet<CarGeofence> CarGeofences
        {
            get; set;
        }
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            // Phát hiện bất thường
            modelBuilder.Entity<RiskAlert>().Property(a => a.DedupeKey).HasMaxLength(200);
            modelBuilder.Entity<RiskAlert>().HasIndex(a => a.DedupeKey).IsUnique();
            modelBuilder.Entity<RiskAlert>().Property(a => a.Rule).HasMaxLength(40);
            modelBuilder.Entity<RiskAlert>().Property(a => a.Status).HasMaxLength(20);
            modelBuilder.Entity<RiskAlert>().Property(a => a.Severity).HasMaxLength(10);
            modelBuilder.Entity<RiskAlert>().HasIndex(a => new { a.Status, a.Severity, a.CreatedAt });
            modelBuilder.Entity<RiskAlert>().HasIndex(a => new { a.UserId, a.Rule });
            modelBuilder.Entity<RiskAlert>().HasOne<User>().WithMany().HasForeignKey(a => a.UserId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<DocumentFingerprint>().Property(f => f.Sha256).HasMaxLength(64);
            modelBuilder.Entity<DocumentFingerprint>().Property(f => f.PerceptualHash).HasMaxLength(64);
            modelBuilder.Entity<DocumentFingerprint>().Property(f => f.FileUrl).HasMaxLength(500);
            modelBuilder.Entity<DocumentFingerprint>().Property(f => f.Source).HasMaxLength(40);
            modelBuilder.Entity<DocumentFingerprint>().HasIndex(f => f.Sha256);
            modelBuilder.Entity<DocumentFingerprint>().HasIndex(f => f.FileUrl).IsUnique();
            modelBuilder.Entity<DocumentFingerprint>().HasOne<User>().WithMany().HasForeignKey(f => f.UserId).OnDelete(DeleteBehavior.Restrict);
            // Theo dõi GPS
            modelBuilder.Entity<TrackingSession>().Property(s => s.Status).HasMaxLength(20);
            modelBuilder.Entity<TrackingSession>().HasIndex(s => new { s.BookingId, s.Status });
            modelBuilder.Entity<TrackingSession>().HasIndex(s => new { s.Status, s.LastSeenAt });
            modelBuilder.Entity<TrackingSession>().HasOne<Booking>().WithMany().HasForeignKey(s => s.BookingId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<TrackingPoint>().HasIndex(p => new { p.BookingId, p.RecordedAt });
            modelBuilder.Entity<TrackingPoint>().HasIndex(p => new { p.SessionId, p.RecordedAt });
            modelBuilder.Entity<TrackingPoint>().HasOne<TrackingSession>().WithMany().HasForeignKey(p => p.SessionId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<TrackingAlert>().Property(a => a.Kind).HasMaxLength(30);
            modelBuilder.Entity<TrackingAlert>().HasIndex(a => new { a.BookingId, a.CreatedAt });
            modelBuilder.Entity<TrackingAlert>().HasIndex(a => a.AcknowledgedAt);
            modelBuilder.Entity<TrackingAlert>().HasOne<Booking>().WithMany().HasForeignKey(a => a.BookingId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<CarGeofence>().HasIndex(g => g.CarId).IsUnique();
            modelBuilder.Entity<CarGeofence>().HasOne<Car>().WithMany().HasForeignKey(g => g.CarId).OnDelete(DeleteBehavior.Cascade);
            // Tin nhắn trong chuyến và xe yêu thích
            modelBuilder.Entity<BookingMessage>().Property(m => m.Body).HasMaxLength(1000);
            modelBuilder.Entity<BookingMessage>().HasIndex(m => new { m.BookingId, m.Id });
            modelBuilder.Entity<BookingMessage>().HasOne(m => m.Booking).WithMany().HasForeignKey(m => m.BookingId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<BookingMessage>().HasOne<User>().WithMany().HasForeignKey(m => m.SenderUserId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<CarFavorite>().HasIndex(f => new { f.UserId, f.CarId }).IsUnique();
            modelBuilder.Entity<CarFavorite>().HasOne<User>().WithMany().HasForeignKey(f => f.UserId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<CarFavorite>().HasOne<Car>().WithMany().HasForeignKey(f => f.CarId).OnDelete(DeleteBehavior.Cascade);
            modelBuilder.Entity<UserNotification>().Property(n => n.Link).HasMaxLength(200);
            modelBuilder.Entity<UserNotification>().HasIndex(n => new { n.UserId, n.IsRead });
            modelBuilder.Entity<Car>().HasIndex(c => new { c.City, c.ListingStatus });
            modelBuilder.Entity<Car>().Property(c => c.City).HasMaxLength(100);
            modelBuilder.Entity<Car>().Property(c => c.ListingStatus).HasMaxLength(20);
            modelBuilder.Entity<Car>().Property(c => c.DeliveryEnabled).HasDefaultValue(true);
            modelBuilder.Entity<CarReview>().HasIndex(r => new { r.CarId, r.IsVisible });
            modelBuilder.Entity<BankMovement>().Property(m => m.Reference).HasMaxLength(120);
            modelBuilder.Entity<BankMovement>().HasIndex(m => m.Reference).IsUnique();
            modelBuilder.Entity<BankMovement>().HasOne<Booking>().WithMany().HasForeignKey(m => m.BookingId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<EmailOutbox>().HasIndex(e => new { e.Status, e.NextAttemptAt });
            modelBuilder.Entity<Promotion>().Property(p => p.Code).HasMaxLength(24);
            modelBuilder.Entity<Promotion>().HasIndex(p => p.Code).IsUnique();
            modelBuilder.Entity<CarReview>().HasIndex(r => r.BookingId).IsUnique();
            modelBuilder.Entity<Car>().HasOne<User>().WithMany().HasForeignKey(c => c.OwnerUserId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<Booking>().HasOne<User>().WithMany().HasForeignKey(b => b.HostUserId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<HostProfile>().HasOne<User>().WithMany().HasForeignKey(h => h.UserId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<HostPayout>().HasOne<Booking>().WithMany().HasForeignKey(p => p.BookingId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<CarAvailabilityBlock>().HasOne<Car>().WithMany().HasForeignKey(b => b.CarId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<SupportTicket>().HasOne<Booking>().WithMany().HasForeignKey(t => t.BookingId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<CarReview>().HasOne<Booking>().WithMany().HasForeignKey(r => r.BookingId).OnDelete(DeleteBehavior.Restrict);
            modelBuilder.Entity<HostProfile>().HasIndex(x => x.UserId).IsUnique();
            modelBuilder.Entity<HostPayout>().HasIndex(x => x.BookingId).IsUnique();
            modelBuilder.Entity<HostPayout>().Property(x => x.BankReference).HasMaxLength(120);
            modelBuilder.Entity<HostPayout>().HasIndex(x => x.BankReference).IsUnique().HasFilter("[BankReference] <> ''");
            modelBuilder.Entity<CarAvailabilityBlock>().HasIndex(x => new { x.CarId, x.StartDate, x.EndDate });
            modelBuilder.Entity<BookingTransaction>().HasIndex(x => x.BankReference).IsUnique().HasFilter("[BankReference] <> ''");
            modelBuilder.Entity<BookingTransaction>().Property(x => x.BankReference).HasMaxLength(120);
            modelBuilder.Entity<BookingEvent>().HasIndex(x => new { x.BookingId, x.CreatedAt });
            modelBuilder.Entity<User>().Property(u => u.Email).HasMaxLength(254);
            modelBuilder.Entity<User>().HasIndex(u => u.Email).IsUnique();
            modelBuilder.Entity<Car>().Property(c => c.LicensePlate).HasMaxLength(32);
            modelBuilder.Entity<Car>().HasIndex(c => c.LicensePlate).IsUnique().HasFilter("[LicensePlate] <> ''");
            modelBuilder.Entity<DriverLicenseVerification>().HasIndex(v => v.UserId).IsUnique();
            modelBuilder.Entity<PasswordResetOtp>().HasIndex(o => o.Email);
            foreach (var entity in modelBuilder.Model.GetEntityTypes())
                foreach (var property in entity.GetProperties().Where(p => p.ClrType == typeof(decimal) || p.ClrType == typeof(decimal?)))
                {
                    property.SetPrecision(18);
                    property.SetScale(2);
                }

            var utcNames = new HashSet<string> { "CreatedAt","SubmittedAt","ReviewedAt","ExpireAt","HoldExpiresAt","TransferredAt","ConfirmedAt",
                "ActualAt","CustomerConfirmedAt","RepliedAt","PaidAt","RecordedAt","AcceptedAt","NextAttemptAt","LeaseExpiresAt","SentAt","ExpiresAt",
                "ReadAt","LastDetectedAt","StartedAt","EndedAt","LastSeenAt","LastPointAt","ConsentAt","ReceivedAt","AcknowledgedAt","UpdatedAt" };
            foreach (var entity in modelBuilder.Model.GetEntityTypes())
                foreach (var property in entity.GetProperties().Where(p => utcNames.Contains(p.Name) && (p.ClrType == typeof(DateTime) || p.ClrType == typeof(DateTime?))))
                    property.SetValueConverter(new UtcTimestampConverter());

            modelBuilder.Entity<Car>()
                .HasMany(c => c.Images)
                .WithOne()
                .HasForeignKey(i => i.CarId)
                .OnDelete(DeleteBehavior.Cascade);
        }

    }
}
