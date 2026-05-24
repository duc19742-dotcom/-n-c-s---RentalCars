using Microsoft.EntityFrameworkCore;
using RentalCars.Api.Models;

namespace RentalCars.Api.Data
{
    public class AppDbContext : DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
        {
            
        }
        public DbSet<Car> Cars { get; set; }
        public DbSet<User> Users { get; set; }
        public DbSet<Booking> Bookings { get; set; }
        public DbSet<PasswordResetOtp> PasswordResetOtps { get; set; }
        public DbSet<Contract> Contracts { get; set; }
        public DbSet<HandoverReport> HandoverReports { get; set; }
        public DbSet<ReturnReport> ReturnReports { get; set; }
        public DbSet<Payment> Payments { get; set; }
        public DbSet<DriverLicenseVerification> DriverLicenseVerifications { get; set; }
        public DbSet<CarImage> CarImages { get; set; }
        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            modelBuilder.Entity<Car>()
                .HasMany(c => c.Images)
                .WithOne()
                .HasForeignKey(i => i.CarId)
                .OnDelete(DeleteBehavior.Cascade);
        }

    }
}
