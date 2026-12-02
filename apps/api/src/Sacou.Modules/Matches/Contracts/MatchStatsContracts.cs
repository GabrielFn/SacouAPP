using Sacou.Modules.Matches.AppendCourtEvents;
using Sacou.Shared.Results;

namespace Sacou.Modules.Matches.Contracts;

/// <summary>
/// The general data of one match of a stream (R105 S2), from <see cref="ICourtSessionResults.DescribeMatchAsync"/>:
/// <see cref="Match"/> is null when the match is open or is not of that stream.
/// </summary>
public sealed record MatchStatsResult(MatchStatsSummary? Match);

/// <summary>
/// One finished match as the replay sees it, never stored: the sets rally by rally, each team and the line of each
/// member of the teams. Only ids and integers, in the key order of <c>stats/match-stats.ts</c>.
/// </summary>
public sealed record MatchStatsSummary(
    Guid MatchId,
    CourtSide? Winner,
    IReadOnlyList<SetPlaySummary> Sets,
    TeamPlaySummary A,
    TeamPlaySummary B,
    IReadOnlyList<MemberPlaySummary> Members);

/// <summary>A set with an active rally: its points and the side that won each rally, in order.</summary>
public sealed record SetPlaySummary(int PointsA, int PointsB, IReadOnlyList<CourtSide> Rallies);

/// <summary>Rallies a team played serving, receiving or in a rotation, and how many it won.</summary>
public sealed record RallyTallySummary(int Rallies, int Won);

/// <summary>A rotation of a team by the zone of its setter (in the free system, of the first of the lineup).</summary>
public sealed record RotationTallySummary(int Index, int Rallies, int Won);

/// <summary>Where the points of a team came from by "De quem foi?": the six always add up to its points.</summary>
public sealed record TeamPointsByKindSummary(int Attack, int Block, int Ace, int Other, int OpponentError, int Unattributed);

/// <summary>A side of the match. <see cref="Rotations"/> null with its rotation off; <see cref="PointsByKind"/> null with "Pontos individuais" off.</summary>
public sealed record TeamPlaySummary(
    int Points,
    int LongestRun,
    RallyTallySummary Serve,
    RallyTallySummary Reception,
    IReadOnlyList<RotationTallySummary>? Rotations,
    TeamPointsByKindSummary? PointsByKind);

/// <summary>A member of a team of the match: the serve only with the rotation of the team on.</summary>
public sealed record MemberPlaySummary(
    Guid MemberId,
    CourtSide Side,
    bool OnCourt,
    int PlusMinus,
    int? Serves,
    int? ServePointsWon,
    PointsByKindSummary? PointsByKind);

/// <summary>The Matches answers another module repeats, so a busy court is the same body everywhere.</summary>
public static class CourtResultErrors
{
    /// <summary>The snapshot of the stream cannot be built now: 503 <c>matches.court-busy</c> with <c>Retry-After</c>.</summary>
    public static readonly Error CourtBusy = CourtErrors.CourtBusy;
}
