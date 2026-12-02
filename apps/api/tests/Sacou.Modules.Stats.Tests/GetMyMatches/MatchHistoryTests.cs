using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Matches.Contracts;
using Sacou.Modules.Sessions.Contracts;
using Sacou.Modules.Stats.GetMyMatches;
using Sacou.Modules.Stats.GetRoundSummary;
using Sacou.Modules.Stats.Projections;
using Xunit;

namespace Sacou.Modules.Stats.Tests.GetMyMatches;

/// <summary>Criteria 3 to 5 of R105 S1: the person's finished matches of a season, from fresh projections only.</summary>
public sealed class MatchHistoryTests
{
    private const int Season = 2026;

    private static readonly Guid Ana = Guid.Parse("00000000-0000-4000-8000-0000000000a1");
    private static readonly Guid Bia = Guid.Parse("00000000-0000-4000-8000-0000000000b1");
    private static readonly Guid AnaElsewhere = Guid.Parse("00000000-0000-4000-8000-0000000000a2");
    private static readonly DateTimeOffset Joined = new(2026, 1, 1, 12, 0, 0, TimeSpan.Zero);
    private static readonly SummaryRules Indoor = new(GameModality.Indoor6x6, MvpEnabled: true, MvpByStats: true, IndividualPoints: false);

    private int nextId;

    /// <summary>A won 15 to 12 and Ana was in B: "Derrota", 12 × 15 from her side.</summary>
    [Fact]
    public void Line_IsFromTheMembersSide()
    {
        var match = Match(teamA: [Bia], teamB: [Ana], CourtSide.A, pointsA: 15, pointsB: 12);
        var round = Round(At(11, 24), [match]);

        var line = Assert.Single(MatchHistory.Of([Of(Ana, [round])], Season));

        Assert.Equal((SummarySide.B, 12, 15, MyMatchResult.Loss), (line.Side, line.PointsFor, line.PointsAgainst, line.Result));
        Assert.Equal((match.MatchId, round.Facts.RoundId, "Racha", true, true), (line.MatchId, line.RoundId, line.GroupName, line.OnCourt, line.CanOpen));
        Assert.Null(line.PlusMinus); // a summary stored before R105 S4 has no line per member
    }

    /// <summary>R105 S4: the balance of the member in that match, "+3" on the row; 0 on the bench.</summary>
    [Fact]
    public void PlusMinus_IsTheMembersLineOfTheMatch()
    {
        var match = Match(teamA: [Bia, Ana], teamB: [AnaElsewhere], CourtSide.A, pointsA: 15, pointsB: 12) with
        {
            Members = [new MatchMemberSummary(Bia, OnCourt: true, -1), new MatchMemberSummary(Ana, OnCourt: true, 3), new MatchMemberSummary(AnaElsewhere, OnCourt: true, -3)],
        };

        Assert.Equal(3, Assert.Single(MatchHistory.Of([Of(Ana, [Round(At(11, 24), [match])])], Season)).PlusMinus);
    }

    [Fact]
    public void Win_AndAManualEndWithoutARally_IsUndecided()
    {
        var won = Match(teamA: [Ana], teamB: [Bia], CourtSide.A, pointsA: 25, pointsB: 20);
        var manual = Match(teamA: [Ana], teamB: [Bia], winner: null, pointsA: 0, pointsB: 0);

        var lines = MatchHistory.Of([Of(Ana, [Round(At(11, 24), [won, manual])])], Season);

        Assert.Equal([(MyMatchResult.Undecided, 0, 0), (MyMatchResult.Win, 25, 20)], lines.Select(line => (line.Result, line.PointsFor, line.PointsAgainst)));
    }

    /// <summary>"No banco": in the team but never on the court in a rally.</summary>
    [Fact]
    public void BenchOnly_IsNotOnCourt()
    {
        var match = Match(teamA: [Ana, Bia], teamB: [], CourtSide.A, pointsA: 1, pointsB: 0, onCourtA: [Bia]);

        Assert.False(Assert.Single(MatchHistory.Of([Of(Ana, [Round(At(11, 24), [match])])], Season)).OnCourt);
    }

    [Fact]
    public void AMatchWithoutTheMember_IsLeftOut()
    {
        var other = Match(teamA: [Bia], teamB: [], CourtSide.A, pointsA: 1, pointsB: 0);

        Assert.Empty(MatchHistory.Of([Of(Ana, [Round(At(11, 24), [other])])], Season));
    }

    /// <summary>Newest round first, across groups; within a round, the last match to end first.</summary>
    [Fact]
    public void Order_IsNewestRoundFirst_ThenLastMatchFirst()
    {
        var first = Match(teamA: [Ana], teamB: [], CourtSide.A, 1, 0);
        var second = Match(teamA: [Ana], teamB: [], CourtSide.A, 2, 0);
        var older = Match(teamA: [AnaElsewhere], teamB: [], CourtSide.A, 3, 0);
        var newest = Match(teamA: [AnaElsewhere], teamB: [], CourtSide.A, 4, 0);

        var lines = MatchHistory.Of(
            [Of(Ana, [Round(At(11, 17), [first, second])]), Of(AnaElsewhere, [Round(At(11, 10), [older]), Round(At(11, 24), [newest])])],
            Season);

        Assert.Equal([newest.MatchId, second.MatchId, first.MatchId, older.MatchId], lines.Select(line => line.MatchId));
    }

    /// <summary>Two rounds starting at the same instant are ordered by id, never by the order the groups came in.</summary>
    [Fact]
    public void Order_OnATie_IsByRoundId()
    {
        var low = Round(At(11, 24), [Match(teamA: [Ana], teamB: [], CourtSide.A, 1, 0)]);
        var high = Round(At(11, 24), [Match(teamA: [AnaElsewhere], teamB: [], CourtSide.A, 1, 0)]);

        var forward = MatchHistory.Of([Of(Ana, [low]), Of(AnaElsewhere, [high])], Season);
        var backward = MatchHistory.Of([Of(AnaElsewhere, [high]), Of(Ana, [low])], Season);

        Assert.Equal([high.Facts.RoundId, low.Facts.RoundId], forward.Select(line => line.RoundId));
        Assert.Equal(forward.Select(line => line.RoundId), backward.Select(line => line.RoundId));
    }

    /// <summary>A canceled round with 3 matches, a round without a stream and another season give no line.</summary>
    [Fact]
    public void CanceledStreamlessAndOtherSeasonRounds_GiveNoLine()
    {
        FinishedMatchSummary Played() => Match(teamA: [Ana], teamB: [], CourtSide.A, 1, 0);
        var canceled = Round(At(11, 24), [Played(), Played(), Played()]);
        var streamless = Round(At(11, 17), [Played()]);
        var nextYear = Round(new DateTimeOffset(Season + 1, 1, 10, 23, 0, 0, TimeSpan.Zero), [Played()]);

        var lines = MatchHistory.Of(
            [Of(Ana, [canceled with { Facts = canceled.Facts with { State = RoundState.Canceled } }, streamless with { Stream = null }, nextYear])],
            Season);

        Assert.Empty(lines);
    }

    /// <summary>A round on 31 December at 22h in São Paulo is 1 January in UTC: its local date keeps it in the old season.</summary>
    [Fact]
    public void Season_IsTheLocalDate()
    {
        var startsAt = new DateTimeOffset(Season, 12, 31, 22, 0, 0, TimeSpan.FromHours(-3));
        var round = Round(startsAt, [Match(teamA: [Ana], teamB: [], CourtSide.A, 1, 0)]);
        var local = round with { Facts = round.Facts with { LocalDate = new DateOnly(Season, 12, 31) } };

        Assert.Single(MatchHistory.Of([Of(Ana, [local])], Season));
        Assert.Empty(MatchHistory.Of([Of(Ana, [local])], Season + 1));
    }

    /// <summary>Question 311: a group the person left shows without its name and does not open.</summary>
    [Fact]
    public void LeftGroup_HasNoName_AndDoesNotOpen()
    {
        var history = Of(Ana, [Round(At(11, 24), [Match(teamA: [Ana], teamB: [], CourtSide.A, 1, 0)])]);
        var left = history with { Membership = history.Membership with { GroupName = "Racha", Active = false, LeftAt = Joined.AddDays(330) } };

        var line = Assert.Single(MatchHistory.Of([left], Season));

        Assert.Equal((null, false), (line.GroupName, line.CanOpen));
    }

    /// <summary>Rounds are compared by the instant, not by the wall clock of the offset they were written in.</summary>
    [Fact]
    public void Order_ComparesTheInstant_NotTheOffsetClock()
    {
        var newer = Round(new DateTimeOffset(Season, 11, 24, 20, 0, 0, TimeSpan.FromHours(-3)), [Match(teamA: [Ana], teamB: [], CourtSide.A, 1, 0)]);
        var older = Round(new DateTimeOffset(Season, 11, 24, 21, 0, 0, TimeSpan.Zero), [Match(teamA: [Ana], teamB: [], CourtSide.A, 2, 0)]);

        var lines = MatchHistory.Of([Of(Ana, [older, newer])], Season);

        Assert.Equal([newer.Facts.RoundId, older.Facts.RoundId], lines.Select(line => line.RoundId));
    }

    private static DateTimeOffset At(int month, int day) => new(Season, month, day, 23, 0, 0, TimeSpan.Zero);

    private static MembershipHistory Of(Guid memberId, IReadOnlyList<RoundProjection> rounds) =>
        new(new UserMembership(Guid.NewGuid(), "Racha", memberId, Active: true, Joined, LeftAt: null, GameModality.Indoor6x6), rounds);

    private FinishedMatchSummary Match(Guid[] teamA, Guid[] teamB, CourtSide? winner, int pointsA, int pointsB, Guid[]? onCourtA = null) =>
        new(NextId(), winner, teamA, teamB, onCourtA ?? teamA, teamB, pointsA, pointsB);

    private RoundProjection Round(DateTimeOffset startsAt, IReadOnlyList<FinishedMatchSummary> matches)
    {
        var roundId = NextId();
        var facts = new RoundFacts(roundId, RoundState.Scheduled, startsAt, DateOnly.FromDateTime(startsAt.UtcDateTime), Indoor);
        var summary = SessionSummary.Empty with { FinishedMatches = matches };
        return new RoundProjection(facts, new CourtStreamHead(roundId, Guid.NewGuid(), 4), 4, "hash", summary);
    }

    private Guid NextId() => new(nextId++, 0, 0, new byte[8]);
}
