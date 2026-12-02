using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Sacou.Http;
using Sacou.Modules.Matches.Contracts;
using Sacou.Modules.Sessions.Contracts;
using Sacou.Modules.Stats.Access;
using Sacou.Modules.Stats.GetMyStats;

namespace Sacou.Modules.Stats.GetMatchStats;

/// <summary>
/// <c>GET /v1/groups/{groupId}/rounds/{roundId}/matches/{matchId}/stats</c> (<c>GetMatchStats</c>, R105 S2): the general
/// data of one finished match to any member of the group (<c>ViewGroup</c>), with the same access as the summary of the
/// round: a round of another group is the same 404 <c>sessions.round-not-found</c> as none, and an open match, a match of
/// another round or a guessed id is the same 404 <c>stats.match-not-found</c>. Computed from the snapshot of the stream on
/// every read, never stored; it may build that snapshot, so it is limited by <c>court-sync</c> (ADR 0062). <c>no-store</c>.
/// </summary>
internal static class GetMatchStatsEndpoint
{
    public const string Name = "GetMatchStats";
    public const string Route = "/rounds/{roundId:guid}/matches/{matchId:guid}/stats";

    public static RouteGroupBuilder MapGetMatchStats(this RouteGroupBuilder group) => group.MapRoundRead(Route, Name, HandleAsync);

    private static async Task<Results<Ok<MatchStatsReport>, ProblemHttpResult>> HandleAsync(
        Guid roundId, Guid matchId, HttpContext context, IRoundFacts rounds, ICourtSessionResults courts, CancellationToken cancellationToken)
    {
        var access = context.StatsAccess();
        var round = await rounds.FindAsync(access.GroupId, roundId, cancellationToken).ConfigureAwait(false);
        if (round is null)
        {
            return ProblemResults.From(RoundDirectoryErrors.RoundNotFound);
        }

        var stream = await courts.FindOfRoundAsync(access.GroupId, roundId, cancellationToken).ConfigureAwait(false);
        if (stream is null)
        {
            return ProblemResults.From(StatsErrors.MatchNotFound);
        }

        var described = await courts.DescribeMatchAsync(stream, round.Summary, matchId, cancellationToken).ConfigureAwait(false);
        return described switch
        {
            null => BusyAnswer(context),
            { Match: { } match } => TypedResults.Ok(MatchStatsReport.From(round, match, access.MemberId)),
            _ => ProblemResults.From(StatsErrors.MatchNotFound),
        };
    }

    private static ProblemHttpResult BusyAnswer(HttpContext context)
    {
        UnavailableRetry.Apply(context.Response, CourtResultErrors.CourtBusy);
        return ProblemResults.From(CourtResultErrors.CourtBusy);
    }
}
