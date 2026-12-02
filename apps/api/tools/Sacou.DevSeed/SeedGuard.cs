using Npgsql;

namespace Sacou.DevSeed;

/// <summary>
/// The only door to the seed: it runs on a developer machine and nowhere else. The environment must be exactly
/// <c>Development</c> and the database must be on this machine (loopback), so neither the production nor the test
/// Neon database can ever be reached. The reason it returns names the rule, never the connection string.
/// </summary>
internal static class SeedGuard
{
    public const string RequiredEnvironment = "Development";

    private static readonly string[] LoopbackHosts = ["localhost", "127.0.0.1", "::1"];

    /// <summary>Null when the seed may run; otherwise the rule that refused it.</summary>
    public static string? Refusal(string? environmentName, string? connectionString)
    {
        if (!string.Equals(environmentName, RequiredEnvironment, StringComparison.Ordinal))
        {
            return "ASPNETCORE_ENVIRONMENT must be Development";
        }

        if (string.IsNullOrWhiteSpace(connectionString))
        {
            return "ConnectionStrings__Sacou is not set";
        }

        return IsLoopback(connectionString) ? null : "the database must be on localhost";
    }

    private static bool IsLoopback(string connectionString)
    {
        try
        {
            var host = new NpgsqlConnectionStringBuilder(connectionString).Host;
            return host is not null && LoopbackHosts.Contains(host, StringComparer.OrdinalIgnoreCase);
        }
        catch (ArgumentException)
        {
            return false;
        }
    }
}
