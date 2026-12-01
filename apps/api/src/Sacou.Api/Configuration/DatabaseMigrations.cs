using Sacou.Modules.Groups;
using Sacou.Modules.Identity;
using Sacou.Modules.Matches;
using Sacou.Modules.Notifications;
using Sacou.Modules.Sessions;
using Sacou.Modules.Stats;

namespace Sacou.Api.Configuration;

/// <summary>Every module's migrations, in the order they depend on each other: the start and the operation commands share it.</summary>
internal static class DatabaseMigrations
{
    public static async Task ApplyAsync(IServiceProvider services, CancellationToken cancellationToken)
    {
        await IdentityModule.MigrateAsync(services, cancellationToken).ConfigureAwait(false);
        await GroupsModule.MigrateAsync(services, cancellationToken).ConfigureAwait(false);
        await SessionsModule.MigrateAsync(services, cancellationToken).ConfigureAwait(false);
        await MatchesModule.MigrateAsync(services, cancellationToken).ConfigureAwait(false);
        await StatsModule.MigrateAsync(services, cancellationToken).ConfigureAwait(false);
        await NotificationsModule.MigrateAsync(services, cancellationToken).ConfigureAwait(false);
    }

    /// <summary>
    /// Whether every module's applied migrations are exactly the ones this build knows (E6.9, criterion 13): none pending
    /// here and none the database has that this build lacks. Reads the history tables only, never migrates.
    /// </summary>
    public static async Task<bool> MatchAsync(IServiceProvider services, CancellationToken cancellationToken) =>
        await IdentityModule.MigrationsMatchAsync(services, cancellationToken).ConfigureAwait(false)
        && await GroupsModule.MigrationsMatchAsync(services, cancellationToken).ConfigureAwait(false)
        && await SessionsModule.MigrationsMatchAsync(services, cancellationToken).ConfigureAwait(false)
        && await MatchesModule.MigrationsMatchAsync(services, cancellationToken).ConfigureAwait(false)
        && await StatsModule.MigrationsMatchAsync(services, cancellationToken).ConfigureAwait(false)
        && await NotificationsModule.MigrationsMatchAsync(services, cancellationToken).ConfigureAwait(false);
}
