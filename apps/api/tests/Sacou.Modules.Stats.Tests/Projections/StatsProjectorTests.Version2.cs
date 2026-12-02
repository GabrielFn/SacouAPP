using Sacou.Modules.Stats.Projections;
using Xunit;

namespace Sacou.Modules.Stats.Tests.Projections;

/// <summary>R105 S4: <c>ProjectionVersion</c> 2, the row of an older version and the new member columns.</summary>
public sealed partial class StatsProjectorTests
{
    /// <summary>
    /// R105 S4, risk 1: a row of an older projection version that cannot be rebuilt now (busy court) is still served,
    /// so the bump never takes a round out of a read; the next read rebuilds it to the current version.
    /// </summary>
    [Fact]
    public async Task OlderVersionRow_ThatCannotBeRebuiltNow_IsServed_AndTheNextReadRebuildsIt()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        store.OlderVersion();
        courts.Busy = true;

        var served = Assert.Single(await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken));
        Assert.Equal(2, served.Summary.Players.Count);
        Assert.Equal(ProjectionKeys.ProjectionVersion - 1, Assert.Single(store.Projections.Values).ProjectionVersion);

        courts.Busy = false;
        _ = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);
        Assert.Equal(ProjectionKeys.ProjectionVersion, Assert.Single(store.Projections.Values).ProjectionVersion);
        Assert.Equal(3, courts.Summaries);
    }

    /// <summary>The serve and the coverage of each player land in the member row (R105 S4).</summary>
    [Fact]
    public async Task MemberRows_CarryTheServeAndTheCoverage()
    {
        rounds.Add(Round());
        courts.Stream(StreamId, eventCount: 4);
        _ = await Projector().ListRoundsAsync(GroupId, TestContext.Current.CancellationToken);

        var ana = Assert.Single(store.Members, row => row.MemberId == Ana);
        Assert.Equal((5, 3, 3, 2), (ana.Serves, ana.ServePointsWon, ana.TeamPointsOnCourt, ana.AttributedTeamPointsOnCourt));
    }
}
