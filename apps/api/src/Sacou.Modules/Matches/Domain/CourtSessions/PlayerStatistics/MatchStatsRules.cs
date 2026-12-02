using System.Collections.Immutable;
using Sacou.Modules.Matches.Domain.CourtSessions.Attributions;
using Sacou.Modules.Matches.Domain.CourtSessions.EventLog;
using Sacou.Modules.Matches.Domain.CourtSessions.Rotation;
using Sacou.Modules.Matches.Domain.CourtSessions.Score;

namespace Sacou.Modules.Matches.Domain.CourtSessions.PlayerStatistics;

/// <summary>Port of <c>stats/match-stats.ts</c> (R105 S2), with the same golden <c>match-stats.json</c>.</summary>
internal static class MatchStatsRules
{
    /// <summary>The rotations in ascending zone, the order of the lines of a team.</summary>
    private static readonly ImmutableArray<int> RotationIndexes = [.. RotationRules.SetterZoneSequence.Order()];

    /// <summary>
    /// The general data of a finished match: the sets rally by rally, the longest run, the serve and the
    /// reception of each team with the team that served right before each point, the rotations, where the
    /// points came from and the line of each member. Only active rallies and the last valid attribution of
    /// each point count (ADR 0031). <c>null</c> for an open match or a match id of another court session.
    /// </summary>
    public static MatchStats? GetMatchStats(ReplayedTimeline<CourtSessionState> timeline, string matchId, bool individualPoints)
    {
        var entries = timeline.Entries;
        var finished = entries.IsEmpty
            ? null
            : entries[^1].State.FinishedMatches.FirstOrDefault(match => string.Equals(match.Match.MatchId, matchId, StringComparison.Ordinal));
        if (finished is null)
        {
            return null;
        }

        ImmutableArray<MatchRally> rallies = [.. RalliesOf(timeline).Where(rally => string.Equals(rally.MatchId, matchId, StringComparison.Ordinal))];
        ImmutableArray<PointAttribution> attributions =
            [.. PointAttributionResolver.Resolve(timeline).Where(attribution => string.Equals(attribution.MatchId, matchId, StringComparison.Ordinal))];
        var sets = SetsOf(rallies);
        var match = finished.Match;
        TeamMatchStats TeamOf(TeamSide side) =>
            TeamStatsOf(side, rallies, sets, attributions, match.Rotations.Of(side) is not null, individualPoints);
        return new MatchStats(
            match.MatchId,
            finished.Winner,
            sets,
            new BySide<TeamMatchStats>(TeamOf(TeamSide.A), TeamOf(TeamSide.B)),
            [.. MembersOf(match, (memberId, side) =>
                MemberOf(memberId, side, rallies, attributions, match.Rotations.Of(side) is not null, individualPoints))]);
    }

    /// <summary>
    /// The line of each member in each finished match, with the court coverage of "De quem foi?", by match id
    /// (R105 S4): the same rules as <see cref="GetMatchStats"/>, the rallies worked out once for the whole round.
    /// </summary>
    public static ImmutableDictionary<string, ImmutableArray<MemberMatchDetail>> GetMemberMatchDetails(
        ReplayedTimeline<CourtSessionState> timeline, bool individualPoints)
    {
        var ralliesByMatch = RalliesOf(timeline).GroupBy(rally => rally.MatchId, StringComparer.Ordinal)
            .ToImmutableDictionary(group => group.Key, group => group.ToImmutableArray(), StringComparer.Ordinal);
        var attributionsByMatch = PointAttributionResolver.Resolve(timeline).GroupBy(attribution => attribution.MatchId, StringComparer.Ordinal)
            .ToImmutableDictionary(group => group.Key, group => group.ToImmutableArray(), StringComparer.Ordinal);
        return StatisticsRules.FinishedMatchesOf(timeline).ToImmutableDictionary(
            finished => finished.Match.MatchId,
            finished =>
            {
                var match = finished.Match;
                var rallies = ralliesByMatch.GetValueOrDefault(match.MatchId, []);
                var attributions = attributionsByMatch.GetValueOrDefault(match.MatchId, []);
                return MembersOf(match, (memberId, side) => new MemberMatchDetail(
                    MemberOf(memberId, side, rallies, attributions, match.Rotations.Of(side) is not null, individualPoints),
                    CoverageOf(memberId, side, rallies, attributions, individualPoints)));
            },
            StringComparer.Ordinal);
    }

    /// <summary>Every active rally of the timeline, in order, the open match too: one pass over the entries.</summary>
    private static IEnumerable<MatchRally> RalliesOf(ReplayedTimeline<CourtSessionState> timeline)
    {
        var entries = timeline.Entries;
        return entries.SelectMany((entry, index) => index == 0 ? [] : RallyOf(entries[index - 1], entry));
    }

    /// <summary>The members of both teams, <c>teams.a</c> then <c>teams.b</c>, each in its order.</summary>
    private static ImmutableArray<T> MembersOf<T>(MatchScore match, Func<string, TeamSide, T> lineOf) =>
        [.. TeamSide.All.SelectMany(side => match.Teams.Of(side).MemberIds.Select(memberId => lineOf(memberId, side)))];

    /// <summary>
    /// The points the member's team won while the member stood on the court, and how many have a resolved answer to
    /// "De quem foi?", an error of the opponent too (R105 S4). Both 0 with "Pontos individuais" off.
    /// </summary>
    private static CourtCoverage CoverageOf(
        string memberId, TeamSide side, ImmutableArray<MatchRally> rallies, ImmutableArray<PointAttribution> attributions, bool individualPoints)
    {
        if (!individualPoints)
        {
            return CourtCoverage.None;
        }

        var answered = attributions.Select(attribution => attribution.PointEventId).ToImmutableHashSet(StringComparer.Ordinal);
        var won = rallies.Where(rally => rally.Team == side && rally.OnCourt.Of(side).Contains(memberId, StringComparer.Ordinal)).ToList();
        return new CourtCoverage(won.Count, won.Count(rally => answered.Contains(rally.PointEventId)));
    }

    /// <summary>An active rally of the match, from the state right before its point (rule 2 of the statistics).</summary>
    private static IEnumerable<MatchRally> RallyOf(TimelineEntry<CourtSessionState> before, TimelineEntry<CourtSessionState> entry)
    {
        if (MatchTallies.RallyMomentOf(before, entry) is not { } moment)
        {
            return [];
        }

        var (match, set, team) = moment;
        var servingState = match.Rotations.Of(set.ServingTeam);
        return
        [
            new MatchRally(
                match.MatchId,
                entry.Event.EventId,
                set.SetNumber,
                team,
                set.ServingTeam,
                servingState is null ? null : RotationRules.GetServingPlayer(servingState.Lineup, servingState.SetterZone),
                new BySide<int?>(match.Rotations.A?.SetterZone, match.Rotations.B?.SetterZone),
                new BySide<ImmutableArray<string>>(
                    MatchTallies.OnCourtInTheRally(match, set.ServingTeam, TeamSide.A),
                    MatchTallies.OnCourtInTheRally(match, set.ServingTeam, TeamSide.B))),
        ];
    }

    private static RallyTally TallyOf(IEnumerable<MatchRally> rallies, TeamSide side)
    {
        var played = rallies.ToList();
        return new RallyTally(played.Count, played.Count(rally => rally.Team == side));
    }

    /// <summary>The sets with an active rally, in order: a set ended by hand before any rally is not here.</summary>
    private static ImmutableArray<SetStats> SetsOf(ImmutableArray<MatchRally> rallies) =>
    [
        .. rallies.Select(rally => rally.SetNumber).Distinct().Select(setNumber =>
        {
            ImmutableArray<TeamSide> winners = [.. rallies.Where(rally => rally.SetNumber == setNumber).Select(rally => rally.Team)];
            return new SetStats(winners.Count(team => team == TeamSide.A), winners.Count(team => team == TeamSide.B), winners);
        }),
    ];

    /// <summary>The most points in a row of the side inside one set: a new set starts the count again.</summary>
    private static int LongestRunOf(ImmutableArray<SetStats> sets, TeamSide side) =>
        sets.Select(set => set.Rallies.Aggregate(
                (Longest: 0, Current: 0),
                (run, team) => team == side ? (Math.Max(run.Longest, run.Current + 1), run.Current + 1) : (run.Longest, 0)).Longest)
            .DefaultIfEmpty(0)
            .Max();

    /// <summary>One line per rotation the team played a rally in, by ascending zone; <c>null</c> with it off.</summary>
    private static ImmutableArray<RotationTally>? RotationsOf(ImmutableArray<MatchRally> rallies, TeamSide side, bool rotationOn)
    {
        if (!rotationOn)
        {
            return null;
        }

        return
        [
            .. RotationIndexes
                .Select(index => (Index: index, Tally: TallyOf(rallies.Where(rally => rally.SetterZones.Of(side) == index), side)))
                .Where(rotation => rotation.Tally.Rallies > 0)
                .Select(rotation => new RotationTally(rotation.Index, rotation.Tally.Rallies, rotation.Tally.Won)),
        ];
    }

    private static PointsByKind CreditedOf(IEnumerable<PointAttribution> attributions) =>
        attributions
            .Where(attribution => PointsByKind.CreditedPointKinds.Contains(attribution.Kind))
            .Aggregate(PointsByKind.None, (points, attribution) => points.Credit(attribution.Kind));

    /// <summary>An error of the opponent counts for the team that scored, and credits nobody (ADR 0031).</summary>
    private static TeamPointsByKind TeamPointsByKindOf(ImmutableArray<PointAttribution> attributions, TeamSide side, int points)
    {
        var ofSide = attributions.Where(attribution => attribution.Team == side).ToList();
        return new TeamPointsByKind(
            CreditedOf(ofSide),
            ofSide.Count(attribution => attribution.Kind == PointKind.OpponentError),
            points - ofSide.Count);
    }

    private static TeamMatchStats TeamStatsOf(
        TeamSide side,
        ImmutableArray<MatchRally> rallies,
        ImmutableArray<SetStats> sets,
        ImmutableArray<PointAttribution> attributions,
        bool rotationOn,
        bool individualPoints)
    {
        var points = rallies.Count(rally => rally.Team == side);
        return new TeamMatchStats(
            points,
            LongestRunOf(sets, side),
            TallyOf(rallies.Where(rally => rally.ServingTeam == side), side),
            TallyOf(rallies.Where(rally => rally.ServingTeam != side), side),
            RotationsOf(rallies, side, rotationOn),
            individualPoints ? TeamPointsByKindOf(attributions, side, points) : null);
    }

    private static MemberMatchStats MemberOf(
        string memberId,
        TeamSide side,
        ImmutableArray<MatchRally> rallies,
        ImmutableArray<PointAttribution> attributions,
        bool rotationOn,
        bool individualPoints)
    {
        var onCourt = TallyOf(rallies.Where(rally => rally.OnCourt.Of(side).Contains(memberId, StringComparer.Ordinal)), side);
        var served = TallyOf(rallies.Where(rally => string.Equals(rally.Server, memberId, StringComparison.Ordinal)), side);
        return new MemberMatchStats(
            memberId,
            side,
            onCourt.Rallies > 0,
            onCourt.Won - (onCourt.Rallies - onCourt.Won),
            rotationOn ? served.Rallies : null,
            rotationOn ? served.Won : null,
            individualPoints ? CreditedOf(attributions.Where(attribution => string.Equals(attribution.Author, memberId, StringComparison.Ordinal))) : null);
    }

    /// <summary>An active rally of one match: the set, the serve and its server, the rotations and the court of that moment.</summary>
    private sealed record MatchRally(
        string MatchId,
        string PointEventId,
        int SetNumber,
        TeamSide Team,
        TeamSide ServingTeam,
        string? Server,
        BySide<int?> SetterZones,
        BySide<ImmutableArray<string>> OnCourt);
}
