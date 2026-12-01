using System.Globalization;
using System.Security.Cryptography;
using Npgsql;
using Sacou.Api.Operations;
using Sacou.Integration.Tests.Backup;
using Xunit;

namespace Sacou.Integration.Tests.Identity;

/// <summary>
/// S2 of E6.9, criteria 12 and 13: <c>delete-account</c> runs against the live database, so it never migrates. A
/// database without the Identity schema, or whose migrations differ from this build's in any module, is refused with
/// 2 before any read of a person, and nothing is created or applied. Each case has its own database.
/// </summary>
public sealed class OperatorAccountDeletionGuardTests(IntegrationDatabase database) : IAsyncLifetime
{
    private const int NameBytes = 4;
    private const string GroupsHistory = "groups.__ef_migrations_history";
    private const string MigrationsDiffer =
        "delete-account: usage: delete-account --uid <Firebase UID> [--dry-run], or the UID in SACOU_DELETE_UID, with SACOU_DATABASE_URL: " +
        "database migrations differ from this image (run the image deployed in the service)";

    private readonly string emptyName = "delete_empty_" + Hex(NameBytes);
    private readonly string migratedName = "delete_migrated_" + Hex(NameBytes);

    private string Empty => WithDatabase(emptyName);

    private string Migrated => WithDatabase(migratedName);

    public async ValueTask InitializeAsync()
    {
        foreach (var name in new[] { emptyName, migratedName })
        {
            await BackupTools.ExecuteAsync(database.ConnectionString, $"CREATE DATABASE {name}");
        }

        await using var api = Api(Migrated);
        await api.MigrateAsync();
    }

    public async ValueTask DisposeAsync()
    {
        NpgsqlConnection.ClearAllPools();
        foreach (var name in new[] { emptyName, migratedName })
        {
            await BackupTools.ExecuteAsync(database.ConnectionString, $"DROP DATABASE IF EXISTS {name} WITH (FORCE)");
        }
    }

    /// <summary>Criterion 12: an empty database (no Identity schema) is a usage error, and the command creates nothing in it.</summary>
    [Theory]
    [InlineData("--uid", "uid-sem-esquema")]
    [InlineData("--dry-run", "--uid", "uid-sem-esquema")]
    public async Task NoIdentitySchema_IsAUsageError_AndCreatesNothing(params string[] arguments)
    {
        var (code, output) = await RunAsync(Empty, arguments);

        Assert.Equal(DeleteAccountCommand.UsageError, code);
        Assert.EndsWith("SACOU_DATABASE_URL has no identity schema (not the API's database)", output.TrimEnd(), StringComparison.Ordinal);
        Assert.DoesNotContain("uid-sem-esquema", output, StringComparison.Ordinal);
        Assert.Equal(0, await BackupTools.CountAsync(Empty, "SELECT count(*) FROM pg_namespace WHERE nspname NOT LIKE 'pg\\_%' AND nspname NOT IN ('public', 'information_schema')"));
    }

    /// <summary>Criterion 13: one migration behind (pending in this build) is refused, and the history stays as it was.</summary>
    [Fact]
    public async Task DatabaseOneMigrationBehind_IsRefused_AndNothingIsApplied()
    {
        var last = await ScalarAsync(Migrated, $"SELECT max(\"MigrationId\") FROM {GroupsHistory}");
        await BackupTools.ExecuteAsync(Migrated, $"DELETE FROM {GroupsHistory} WHERE \"MigrationId\" = '{last}'");
        var before = await HistoryAsync();

        var (code, output) = await RunAsync(Migrated, ["--uid", "uid-x"]);

        Assert.Equal((DeleteAccountCommand.UsageError, MigrationsDiffer), (code, output.TrimEnd()));
        Assert.Equal(before, await HistoryAsync());
    }

    /// <summary>Criterion 13: a migration the database has and this build lacks (an old image) is refused too.</summary>
    [Fact]
    public async Task DatabaseWithAnUnknownMigration_IsRefused()
    {
        await BackupTools.ExecuteAsync(
            Migrated, "INSERT INTO identity.__ef_migrations_history (\"MigrationId\", \"ProductVersion\") VALUES ('29991231000000_FromANewerImage', '10.0.0')");

        var (code, output) = await RunAsync(Migrated, ["--dry-run", "--uid", "uid-x"]);

        Assert.Equal((DeleteAccountCommand.UsageError, MigrationsDiffer), (code, output.TrimEnd()));
    }

    /// <summary>The same database, its history exactly this build's, passes the guards (a login with no account is 3).</summary>
    [Fact]
    public async Task DatabaseOfThisBuild_PassesTheGuards()
    {
        var (code, output) = await RunAsync(Migrated, ["--uid", "uid-x"]);

        Assert.Equal((DeleteAccountCommand.NoAccount, "delete-account: no account with this uid; nothing written"), (code, output.TrimEnd()));
    }

    private Task<string> HistoryAsync() => ScalarAsync(
        Migrated,
        $"SELECT string_agg(\"MigrationId\", ',' ORDER BY \"MigrationId\") FROM (SELECT \"MigrationId\" FROM identity.__ef_migrations_history UNION ALL SELECT \"MigrationId\" FROM {GroupsHistory}) h");

    private async Task<(int Code, string Output)> RunAsync(string connectionString, string[] arguments)
    {
        await using var api = Api(connectionString);
        var command = OperationCommands.TryMatch([DeleteAccountCommand.Name, .. arguments]);
        await using var output = new StringWriter(CultureInfo.InvariantCulture);
        var code = await command!.RunAsync(api.Services, output, TestContext.Current.CancellationToken);
        return (code, output.ToString());
    }

    private static async Task<string> ScalarAsync(string connectionString, string sql)
    {
        await using var connection = new NpgsqlConnection(connectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        return (string)(await command.ExecuteScalarAsync(TestContext.Current.CancellationToken))!;
    }

    private ApiWithDatabase Api(string connectionString) =>
        new(database, new Dictionary<string, string?>(StringComparer.Ordinal) { ["ConnectionStrings:Sacou"] = connectionString });

    private string WithDatabase(string name) => new NpgsqlConnectionStringBuilder(database.ConnectionString) { Database = name }.ConnectionString;

    private static string Hex(int bytes) => Convert.ToHexString(RandomNumberGenerator.GetBytes(bytes)).ToLowerInvariant();
}
