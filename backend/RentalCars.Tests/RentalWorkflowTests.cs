using System.ComponentModel.DataAnnotations;
using System.Text.Json;
using RentalCars.Api.Dtos;
using RentalCars.Api.Models;

namespace RentalCars.Tests;

public class RentalWorkflowTests
{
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
}
