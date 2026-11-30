using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Sacou.Http.RateLimiting;
using Sacou.Modules.Groups.Contracts;

namespace Sacou.Modules.Groups.Infrastructure;

/// <summary>The Groups persistence wiring, shared by the API and the design-time factory (ADR 0037).</summary>
internal static class GroupsDatabase
{
    public const string ConnectionStringName = "Sacou";

    public static IServiceCollection AddGroupsDatabase(this IServiceCollection services, IConfiguration configuration)
    {
        // Read when the context is built, so a missing value fails the first query, never at composition.
        services.AddDbContext<GroupsDbContext>(options => Configure(
            options, configuration.GetConnectionString(ConnectionStringName) ?? string.Empty));
        services.AddScoped<IGroupStore, PostgresGroupStore>();
        services.AddScoped<IGroupSettingsStore, PostgresGroupSettingsStore>();
        services.AddScoped<IMemberLevelStore, PostgresMemberLevelStore>();
        services.AddScoped<PostgresContentReportStore>();
        services.AddScoped<IContentReportStore>(provider => provider.GetRequiredService<PostgresContentReportStore>());
        services.AddScoped<IContentReportRetention>(provider => provider.GetRequiredService<PostgresContentReportStore>());
        // The pool fits the two-connection routes the limiter lets run together, checked on start (ADR 0062, D4).
        services.AddSingleton<IValidateOptions<RateLimitingOptions>>(new DualConnectionPoolValidator(configuration));
        return services;
    }

    public static DbContextOptionsBuilder Configure(DbContextOptionsBuilder options, string connectionString) =>
        options.UseNpgsql(connectionString, npgsql => npgsql.MigrationsHistoryTable(
            GroupsDbContext.MigrationsHistoryTable, GroupsDbContext.Schema));

    public static async Task MigrateAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        var scope = services.CreateAsyncScope();
        await using (scope.ConfigureAwait(false))
        {
            var database = scope.ServiceProvider.GetRequiredService<GroupsDbContext>();
            await database.Database.MigrateAsync(cancellationToken).ConfigureAwait(false);
        }
    }

    /// <summary>Whether the migrations applied are exactly this build's, none missing and none unknown (E6.9): reads only.</summary>
    public static async Task<bool> MigrationsMatchAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        var scope = services.CreateAsyncScope();
        await using (scope.ConfigureAwait(false))
        {
            var database = scope.ServiceProvider.GetRequiredService<GroupsDbContext>().Database;
            var applied = await database.GetAppliedMigrationsAsync(cancellationToken).ConfigureAwait(false);
            return applied.ToHashSet(StringComparer.Ordinal).SetEquals(database.GetMigrations());
        }
    }
}
