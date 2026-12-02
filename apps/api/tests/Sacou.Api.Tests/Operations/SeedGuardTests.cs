using Sacou.DevSeed;
using Xunit;

namespace Sacou.Api.Tests.Operations;

/// <summary>The emulator seed (apps/api/tools/Sacou.DevSeed) writes only to a database on this machine, in Development.</summary>
public sealed class SeedGuardTests
{
    private const string Local = "Host=localhost;Port=55432;Database=postgres;Username=postgres;Password=not-a-secret";

    [Fact]
    public void Development_OnLocalhost_IsAllowed()
    {
        Assert.Null(SeedGuard.Refusal("Development", Local));
        Assert.Null(SeedGuard.Refusal("Development", Local.Replace("localhost", "127.0.0.1", StringComparison.Ordinal)));
        Assert.Null(SeedGuard.Refusal("Development", Local.Replace("localhost", "::1", StringComparison.Ordinal)));
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    [InlineData("development")]
    [InlineData("")]
    [InlineData(null)]
    public void OutsideDevelopment_IsRefused(string? environment) =>
        Assert.NotNull(SeedGuard.Refusal(environment, Local));

    [Theory]
    [InlineData("Host=ep-cool-name-123456.sa-east-1.aws.neon.tech;Database=neondb;Username=u;Password=p")]
    [InlineData("Host=10.0.0.5;Database=postgres;Username=u;Password=p")]
    [InlineData("Host=localhost.evil.example;Database=postgres;Username=u;Password=p")]
    [InlineData("Host=localhost,x.neon.tech;Database=postgres;Username=u;Password=p")]
    [InlineData("not a connection string")]
    [InlineData("")]
    [InlineData(null)]
    public void DevelopmentButNotLocal_IsRefused(string? connectionString) =>
        Assert.NotNull(SeedGuard.Refusal("Development", connectionString));

    [Fact]
    public void TheRefusal_NeverCarriesTheConnectionString()
    {
        var reason = SeedGuard.Refusal("Production", Local);

        Assert.DoesNotContain("not-a-secret", reason, StringComparison.Ordinal);
    }
}
