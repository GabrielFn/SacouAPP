using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Sacou.Modules.Identity.Authentication;
using Sacou.Modules.Identity.Contracts;
using Sacou.Modules.Identity.CurrentUsers;
using Sacou.Modules.Identity.DeleteAccountByOperator;
using Sacou.Modules.Identity.DeleteMyAccount;
using Sacou.Modules.Identity.ExportMyData;
using Sacou.Modules.Identity.GetDeletionBlockers;
using Sacou.Modules.Identity.GetMyProfile;
using Sacou.Modules.Identity.Infrastructure;
using Sacou.Modules.Identity.Metrics;
using Sacou.Modules.Identity.ReapplyDeletions;
using Sacou.Modules.Identity.SaveMyProfile;
using Sacou.Modules.Identity.SignIn;
using Sacou.Shared.Results;
using Sacou.Shared.Retention;

namespace Sacou.Modules.Identity;

/// <summary>
/// Login, users and profiles: Firebase ID token check, <c>identity.users</c>, <c>POST /v1/me</c> (ADR 0036, ADR 0037)
/// the person's profile, <c>/v1/me/profile</c> (ADR 0051), and the person's own data: the export and what blocks the
/// deletion, and the deletion itself (E3.16, ADR 0056), whose sections and erasures the other modules add through
/// <see cref="IAccountExportSection"/> and <see cref="IAccountErasure"/>.
/// </summary>
public static class IdentityModule
{
    /// <summary>The default authentication scheme of the API.</summary>
    public const string AuthenticationScheme = "Firebase";

    /// <summary>The client that fetches the Google signing keys. Public so a test can replace its handler.</summary>
    public const string SigningKeysHttpClientName = "Sacou.Identity.SigningKeys";

    /// <summary>The client that fetches the keys of the Google OIDC tokens of the internal routes. Public so a test can replace its handler.</summary>
    public const string ServiceCallerKeysHttpClientName = "Sacou.Identity.ServiceCallerKeys";

    public static IServiceCollection AddIdentityModule(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        services.TryAddSingleton(TimeProvider.System);
        services.AddFirebaseAuthentication(configuration);
        services.AddIdentityDatabase(configuration);
        services.AddScoped<SignInHandler>();
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, HttpCurrentUser>();
        services.AddScoped<IRegisteredUsers, StoreRegisteredUsers>();
        services.AddScoped<SaveMyProfileHandler>();
        services.AddScoped<IPlayerProfiles, StorePlayerProfiles>();
        services.AddScoped<ExportMyDataHandler>();
        services.AddScoped<GetDeletionBlockersHandler>();
        services.AddScoped<DeleteMyAccountHandler>();
        services.AddScoped<IAccountExportSection, AccountExportSection>();
        services.AddScoped<IAccountExportSection, ProfileExportSection>();
        // The operator's counts (E7.2, ADR 0085, D2).
        services.AddScoped<IIdentityMetrics, PostgresIdentityMetrics>();
        // The deletions reapplied after a restore, run by the API's operation command, never by a route (E6.3).
        services.AddSingleton<IDeletionMarkSource, PostgresDeletionMarkSource>();
        services.AddScoped<IRestoredAccounts, PostgresRestoredAccounts>();
        services.AddScoped<ReapplyDeletionsHandler>();
        // The deletion the operator runs for a request by e-mail, by the same command mode, never by a route (E6.9).
        services.AddScoped<DeleteAccountByOperatorHandler>();
        // The marks go after 60 days, on the internal pump route's sweep (E6.5, ADR 0086).
        services.AddScoped<IRetentionCleanup, PostgresDeletionMarkPurge>();
        return services;
    }

    public static IEndpointRouteBuilder MapIdentityEndpoints(this IEndpointRouteBuilder endpoints) =>
        endpoints.MapSignIn().MapGetMyProfile().MapSaveMyProfile().MapExportMyData().MapGetDeletionBlockers()
            .MapDeleteMyAccount();

    /// <summary>Applies the Identity migrations. The API calls it when <c>Database:MigrateOnStartup</c> is true.</summary>
    public static Task MigrateAsync(IServiceProvider services, CancellationToken cancellationToken = default) =>
        IdentityDatabase.MigrateAsync(services, cancellationToken);

    /// <summary>Whether the Identity migrations applied are exactly this build's (E6.9): never migrates.</summary>
    public static Task<bool> MigrationsMatchAsync(IServiceProvider services, CancellationToken cancellationToken = default) =>
        MigrationHistory.MatchesAsync<IdentityDbContext>(services, cancellationToken);

    /// <summary>
    /// Whether the API's database has the Identity schema (E6.3, criterion 16): the reapply runs only on a restored
    /// backup, so an empty or wrong database is refused before any migration creates the schema from nothing.
    /// </summary>
    public static async Task<bool> SchemaExistsAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        var scope = services.CreateAsyncScope();
        await using (scope.ConfigureAwait(false))
        {
            var database = scope.ServiceProvider.GetRequiredService<IdentityDbContext>().Database;
            return await database.SqlQuery<bool>($"SELECT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = {IdentityDbContext.Schema}) AS \"Value\"")
                .SingleAsync(cancellationToken).ConfigureAwait(false);
        }
    }

    /// <summary>
    /// Reapplies, to the API's database (a restored backup), the deletions of the database at
    /// <paramref name="sourceConnectionString"/> (E6.3). Called only by the operation command, before the API serves it.
    /// Refused, writing nothing, when the dump is older than <see cref="DeletionMarkRetention"/>, the source is unreadable
    /// or can write, or the restored database has marks the source lacks (S2).
    /// </summary>
    public static async Task<Result<ReapplyDeletionsSummary>> ReapplyDeletionsAsync(
        IServiceProvider services, string sourceConnectionString, DateTimeOffset dumpCreatedAt, CancellationToken cancellationToken = default)
    {
        var scope = services.CreateAsyncScope();
        await using (scope.ConfigureAwait(false))
        {
            return await scope.ServiceProvider.GetRequiredService<ReapplyDeletionsHandler>()
                .HandleAsync(sourceConnectionString, dumpCreatedAt, cancellationToken).ConfigureAwait(false);
        }
    }

    /// <summary>
    /// Deletes, as the operator, the account of the Firebase login <paramref name="uid"/> (E6.9), with the steps of
    /// <c>DELETE /v1/me</c> and the promotion of question 231. Called only by the operation command, never by a route.
    /// </summary>
    public static async Task<Result<OperatorAccountDeletion>> DeleteAccountAsync(
        IServiceProvider services, string uid, CancellationToken cancellationToken = default)
    {
        var scope = services.CreateAsyncScope();
        await using (scope.ConfigureAwait(false))
        {
            return await scope.ServiceProvider.GetRequiredService<DeleteAccountByOperatorHandler>()
                .HandleAsync(uid, cancellationToken).ConfigureAwait(false);
        }
    }

    /// <summary>
    /// The <c>--dry-run</c> of <see cref="DeleteAccountAsync"/> (E6.9, criterion 11): finds the account and counts the
    /// groups that would get a new admin, writing nothing.
    /// </summary>
    public static async Task<Result<OperatorAccountDeletion>> PreviewAccountDeletionAsync(
        IServiceProvider services, string uid, CancellationToken cancellationToken = default)
    {
        var scope = services.CreateAsyncScope();
        await using (scope.ConfigureAwait(false))
        {
            return await scope.ServiceProvider.GetRequiredService<DeleteAccountByOperatorHandler>()
                .PreviewAsync(uid, cancellationToken).ConfigureAwait(false);
        }
    }
}
