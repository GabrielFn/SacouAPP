using System.Reflection;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Sacou.Http;
using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Matches.Contracts;
using Sacou.Modules.Sessions.Contracts;
using Sacou.Modules.Stats.Access;
using Sacou.Modules.Stats.GetMatchStats;
using Xunit;

namespace Sacou.Modules.Stats.Tests.GetMatchStats;

/// <summary>A busy snapshot (<c>DescribeMatchAsync</c> returns null) is a 503 <c>matches.court-busy</c> with no data of the match.</summary>
public sealed class GetMatchStatsBusyTests
{
    private static readonly Guid GroupId = Guid.Parse("00000000-0000-4000-8000-000000000001");
    private static readonly Guid RoundId = Guid.Parse("00000000-0000-4000-8000-000000000002");
    private static readonly Guid MatchId = Guid.Parse("00000000-0000-4000-8000-000000000003");

    [Fact]
    public async Task ABusySnapshot_Is503CourtBusy_WithoutData()
    {
        var rules = new SummaryRules(GameModality.Indoor6x6, MvpEnabled: true, MvpByStats: true, IndividualPoints: true);
        var round = new RoundFacts(RoundId, RoundState.Scheduled, DateTimeOffset.UnixEpoch, new DateOnly(2026, 11, 20), rules);
        var context = new DefaultHttpContext();
        context.Features.Set(new StatsAccess(GroupId, Guid.NewGuid(), Guid.NewGuid(), GroupRole.Player));
        var handler = typeof(GetMatchStatsEndpoint).GetMethod("HandleAsync", BindingFlags.NonPublic | BindingFlags.Static)!;

        dynamic call = handler.Invoke(null, [RoundId, MatchId, context, new FakeRounds(round), new BusyCourts(), CancellationToken.None])!;
        object answered = (await call).Result;

        var problem = Assert.IsType<ProblemHttpResult>(answered);
        Assert.Equal(StatusCodes.Status503ServiceUnavailable, problem.StatusCode);
        Assert.Equal("matches.court-busy", problem.ProblemDetails.Extensions["code"]?.ToString());
        Assert.Equal(UnavailableRetry.RetryAfterSeconds.ToString(System.Globalization.CultureInfo.InvariantCulture), context.Response.Headers.RetryAfter.ToString());
        Assert.Null(problem.ProblemDetails.Detail);
        Assert.DoesNotContain(MatchId.ToString(), JsonSerializer.Serialize(problem.ProblemDetails.Extensions), StringComparison.Ordinal);
    }

    private sealed class FakeRounds(RoundFacts round) : IRoundFacts
    {
        public Task<RoundFacts?> FindAsync(Guid groupId, Guid roundId, CancellationToken cancellationToken) =>
            Task.FromResult<RoundFacts?>(groupId == GroupId && roundId == RoundId ? round : null);

        public Task<IReadOnlyList<RoundFacts>> ListAsync(Guid groupId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<RoundFacts>>([round]);
    }

    private sealed class BusyCourts : ICourtSessionResults
    {
        public Task<CourtStreamHead?> FindOfRoundAsync(Guid groupId, Guid roundId, CancellationToken cancellationToken) =>
            Task.FromResult<CourtStreamHead?>(new CourtStreamHead(roundId, Guid.NewGuid(), 3));

        public Task<IReadOnlyList<CourtStreamHead>> ListOfGroupAsync(Guid groupId, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyList<CourtStreamHead>>([]);

        public Task<CourtSessionResults?> SummarizeAsync(CourtStreamHead stream, SummaryRules rules, CancellationToken cancellationToken) =>
            Task.FromResult<CourtSessionResults?>(null);

        public Task<MatchStatsResult?> DescribeMatchAsync(CourtStreamHead stream, SummaryRules rules, Guid matchId, CancellationToken cancellationToken) =>
            Task.FromResult<MatchStatsResult?>(null);
    }
}
