using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Sacou.Modules.Identity.Contracts;

/// <summary>
/// Whether a module's database has exactly the migrations its build knows (E6.9, criterion 13, ADR 0091, D4): none
/// pending here and none the database has that the build lacks. Reads the history table only, never migrates. Here
/// because every module with a database already references the Identity; each module passes its own context.
/// </summary>
public static class MigrationHistory
{
    public static async Task<bool> MatchesAsync<TContext>(IServiceProvider services, CancellationToken cancellationToken)
        where TContext : DbContext
    {
        var scope = services.CreateAsyncScope();
        await using (scope.ConfigureAwait(false))
        {
            var database = scope.ServiceProvider.GetRequiredService<TContext>().Database;
            var applied = await database.GetAppliedMigrationsAsync(cancellationToken).ConfigureAwait(false);
            return applied.ToHashSet(StringComparer.Ordinal).SetEquals(database.GetMigrations());
        }
    }
}
