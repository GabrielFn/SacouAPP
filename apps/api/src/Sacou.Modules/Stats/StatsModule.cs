using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Sacou.Modules.Identity.Contracts;
using Sacou.Modules.Stats.Access;
using Sacou.Modules.Stats.AccountData;
using Sacou.Modules.Stats.CastMvpVote;
using Sacou.Modules.Stats.GetMvpVoting;
using Sacou.Modules.Stats.GetMvpVotingResult;
using Sacou.Modules.Stats.GetMatchStats;
using Sacou.Modules.Stats.GetMyMatches;
using Sacou.Modules.Stats.GetMyStats;
using Sacou.Modules.Stats.GetRoundSummary;
using Sacou.Modules.Stats.Infrastructure;
using Sacou.Modules.Stats.MvpVoting;
using Sacou.Modules.Stats.Projections;
using Sacou.Modules.Stats.RatingParameters;

namespace Sacou.Modules.Stats;

/// <summary>The projections of the after-game and the hidden rating, in the <c>stats</c> schema (ADR 0071).</summary>
public static class StatsModule
{
    /// <summary>Loads the rating parameters right here: with a corrupt file, the API does not start.</summary>
    public static IServiceCollection AddStatsModule(this IServiceCollection services, IConfiguration configuration)
    {
        ArgumentNullException.ThrowIfNull(configuration);
        services.TryAddSingleton(TimeProvider.System);
        services.AddSingleton(EmbeddedRatingParams.Load());
        services.AddStatsDatabase(configuration);
        services.AddOptions<StatsRebuildOptions>().Bind(configuration.GetSection(StatsRebuildOptions.SectionName)).ValidateOnStart();
        services.TryAddEnumerable(ServiceDescriptor.Singleton<IValidateOptions<StatsRebuildOptions>, StatsRebuildOptionsValidator>());
        // One budget per request, one turn per group in the process (ADR 0081, Part 2).
        services.AddScoped<RebuildBudget>();
        services.AddSingleton<GroupRebuildGate>();
        services.AddScoped<StatsProjector>();
        services.AddScoped<RatingProjector>();
        services.AddScoped<IMvpVotingRounds, ProjectedMvpVotingRounds>();
        services.AddScoped<GetMvpVotingHandler>();
        services.AddScoped<CastMvpVoteHandler>();
        services.AddScoped<MvpOutcomes>();
        services.AddScoped<GetMvpVotingResultHandler>();
        // The person's after-game in the export, never the rating (ADR 0071).
        services.AddScoped<IAccountExportSection, StatsExportSection>();
        // Only the votes the person gave (ADR 0072, D7).
        services.AddScoped<IAccountExportSection, MvpVotesExportSection>();
        return services;
    }

    /// <summary>
    /// The summary of a round, the ballot, the vote and the result of the MVP (ADR 0072) behind the Stats' group filter, and the
    /// person's own season and matches outside it (on the closed list of the route guard). The summary and those may replay a
    /// stale stream, so both are under <c>court-sync</c>.
    /// </summary>
    public static IEndpointRouteBuilder MapStatsEndpoints(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapStatsRoutes().MapGetRoundSummary().MapGetMatchStats().MapGetMvpVoting().MapCastMvpVote().MapGetMvpVotingResult();
        endpoints.MapGetMyStats().MapGetMyMatches();
        return endpoints;
    }

    /// <summary>Applies the Stats migrations. The API calls it after the Matches ones.</summary>
    public static Task MigrateAsync(IServiceProvider services, CancellationToken cancellationToken = default) =>
        StatsDatabase.MigrateAsync(services, cancellationToken);

    /// <summary>Whether the Stats migrations applied are exactly this build's (E6.9): never migrates.</summary>
    public static Task<bool> MigrationsMatchAsync(IServiceProvider services, CancellationToken cancellationToken = default) =>
        MigrationHistory.MatchesAsync<StatsDbContext>(services, cancellationToken);
}
