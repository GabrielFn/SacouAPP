using System.Collections.Immutable;
using Sacou.Modules.Matches.Domain.CourtSessions.EventLog;
using Sacou.Modules.Matches.Domain.CourtSessions.Score;

namespace Sacou.Modules.Matches.Domain.CourtSessions.PlayerStatistics;

/// <summary>Port of <c>stats/round-summary.ts</c> and <c>stats/side-highlights.ts</c> (E3.9, ADR 0071).</summary>
internal static class RoundSummaryRules
{
    /// <summary>
    /// The after-game of a court session, computed from the timeline and the options of the round, never
    /// recorded: the finished matches with the balance of each member, the statistics of each member with
    /// the serve and the coverage of "De quem foi?" (R105 S4), the highlights by side, the MVP of the day
    /// from the scoreboard and, on the sand only, the ranking of the day. The open match counts nothing.
    /// The rallies are worked out once and shared (part 1, condition 1).
    /// </summary>
    public static RoundSummary GetRoundSummary(ReplayedTimeline<CourtSessionState> timeline, RoundSummaryOptions options)
    {
        var rallies = MatchTallies.PlayedRallies(timeline);
        var details = MatchStatsRules.GetMemberMatchDetails(timeline, options.IndividualPoints);
        var finishedMatches = MatchResults.Of(StatisticsRules.FinishedMatchesOf(timeline), rallies);
        var players = PlayersOf(StatisticsRules.GetPlayerStats(timeline, rallies), options.IndividualPoints);
        ImmutableArray<BeachTeamStanding>? ranking = options.Modality.IsBeach ? BeachRanking.Of(finishedMatches) : null;
        return new RoundSummary(
            MvpByStats.FormulaVersion,
            [.. finishedMatches.Select(match => new RoundFinishedMatch(match, BalancesOf(details.GetValueOrDefault(match.MatchId, []))))],
            [.. players.Select(player => WithExtras(player, [.. details.Values.SelectMany(lines => lines)
                .Where(detail => string.Equals(detail.Line.MemberId, player.MemberId, StringComparison.Ordinal))]))],
            HighlightsOf(StatisticsRules.GetSideStats(timeline)),
            MvpOf(options, players, finishedMatches, ranking),
            ranking);
    }

    /// <summary>
    /// "Time que mais venceu" and "Maior sequência" of screen 12: the side ahead, or <c>null</c> on a tie,
    /// so the screen hides the card.
    /// </summary>
    public static SideHighlights HighlightsOf(BySide<SideStats> sides)
    {
        var (a, b) = (sides.A, sides.B);
        return new SideHighlights(
            a.Wins == b.Wins ? null : new MostWinsHighlight(a.Wins > b.Wins ? TeamSide.A : TeamSide.B, Math.Max(a.Wins, b.Wins)),
            a.LongestWinStreak == b.LongestWinStreak
                ? null
                : new LongestStreakHighlight(
                    a.LongestWinStreak > b.LongestWinStreak ? TeamSide.A : TeamSide.B,
                    Math.Max(a.LongestWinStreak, b.LongestWinStreak)));
    }

    /// <summary>
    /// With "pontos individuais" off the attributions still arrive (the server never refuses them, the
    /// option may change during the round), but they credit nobody (E3.9, 3.5).
    /// </summary>
    private static ImmutableArray<PlayerStats> PlayersOf(ImmutableArray<PlayerStats> players, bool individualPoints) =>
        individualPoints ? players : [.. players.Select(player => player with { PointsByKind = PointsByKind.None })];

    private static ImmutableArray<MatchMemberBalance> BalancesOf(ImmutableArray<MemberMatchDetail> details) =>
        [.. details.Select(detail => new MatchMemberBalance(detail.Line.MemberId, detail.Line.OnCourt, detail.Line.PlusMinus))];

    /// <summary>The serve is known only with the rotation of the team on: a <c>null</c> adds nothing.</summary>
    private static RoundPlayerStats WithExtras(PlayerStats player, ImmutableArray<MemberMatchDetail> details) => new(
        player,
        details.Sum(detail => detail.Line.Serves ?? 0),
        details.Sum(detail => detail.Line.ServePointsWon ?? 0),
        details.Sum(detail => detail.Coverage.TeamPointsOnCourt),
        details.Sum(detail => detail.Coverage.AttributedTeamPointsOnCourt));

    private static DayMvp? MvpOf(
        RoundSummaryOptions options,
        ImmutableArray<PlayerStats> players,
        ImmutableArray<FinishedMatchResult> finishedMatches,
        ImmutableArray<BeachTeamStanding>? ranking)
    {
        if (!options.MvpEnabled || !options.MvpByStats)
        {
            return null;
        }

        return ranking is { } standings ? MvpByStats.OfTeams(standings) : MvpByStats.OfPlayers(players, finishedMatches);
    }
}
