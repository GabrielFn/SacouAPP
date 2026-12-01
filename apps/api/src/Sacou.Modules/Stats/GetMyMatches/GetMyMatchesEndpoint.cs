using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Sacou.Http;
using Sacou.Http.RateLimiting;
using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Identity.Contracts;
using Sacou.Modules.Stats.GetMyStats;
using Sacou.Modules.Stats.Projections;
using Sacou.Shared.Results;

namespace Sacou.Modules.Stats.GetMyMatches;

/// <summary>
/// <c>GET /v1/me/matches?year=2026</c> (<c>GetMyMatches</c>, R105 S1): the person's own finished matches of the season,
/// resolved from the token; there is no route for the matches of someone else. Every group of the person is freshened,
/// which may replay the stale rounds, so it is limited by <c>court-sync</c> (ADR 0062), as <c>/v1/me/stats</c>.
/// <c>no-store</c>.
/// </summary>
internal static class GetMyMatchesEndpoint
{
    public const string Name = "GetMyMatches";
    public const string Route = "/v1/me/matches";

    public static IEndpointRouteBuilder MapGetMyMatches(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet(Route, HandleAsync).WithName(Name).RequireAuthorization().RequireRateLimiting(RateLimitPolicies.CourtSync)
            .WithNoStore()
            .ProducesProblem(StatusCodes.Status400BadRequest)
            .ProducesProblem(StatusCodes.Status403Forbidden);
        return endpoints;
    }

    private static async Task<Results<Ok<MyMatchesReport>, ProblemHttpResult>> HandleAsync(
        string? year,
        ICurrentUser currentUser,
        IUserMemberships memberships,
        StatsProjector projector,
        TimeProvider time,
        CancellationToken cancellationToken)
    {
        var report = await ReportAsync(year, currentUser, memberships, projector, time, cancellationToken).ConfigureAwait(false);
        return report.ToHttpResult(TypedResults.Ok);
    }

    private static async Task<Result<MyMatchesReport>> ReportAsync(
        string? year,
        ICurrentUser currentUser,
        IUserMemberships memberships,
        StatsProjector projector,
        TimeProvider time,
        CancellationToken cancellationToken)
    {
        if (Seasons.Parse(year, time.GetUtcNow()) is not { } season)
        {
            return Result.Failure<MyMatchesReport>(StatsErrors.YearInvalid);
        }

        var user = await currentUser.GetAsync(cancellationToken).ConfigureAwait(false);
        if (user.IsFailure)
        {
            return Result.Failure<MyMatchesReport>(user.Error);
        }

        var found = await memberships.ListAsync(user.Value.UserId, cancellationToken).ConfigureAwait(false);
        var histories = new List<MembershipHistory>(found.Count);
        foreach (var membership in found)
        {
            var rounds = await projector.GetGroupAsync(membership.GroupId, cancellationToken).ConfigureAwait(false);
            histories.Add(new MembershipHistory(membership, rounds));
        }

        return Result.Success(new MyMatchesReport(season, MatchHistory.Of(histories, season)));
    }
}
