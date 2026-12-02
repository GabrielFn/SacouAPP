using System.Collections.Immutable;
using Sacou.Modules.Matches.Domain.CourtSessions.Score;

namespace Sacou.Modules.Matches.Domain.CourtSessions.PlayerStatistics;

/// <summary>Rallies a team played in some situation (serving, receiving, a rotation) and how many it won.</summary>
internal sealed record RallyTally(int Rallies, int Won);

/// <summary>A rotation of a team, by the zone of its setter (in the free system, of the first of the lineup).</summary>
internal sealed record RotationTally(int Index, int Rallies, int Won);

/// <summary>
/// Where the points of a team came from, by "De quem foi?": the credited kinds, the errors of the
/// opponent and the points nobody answered, so the six always add up to the points.
/// </summary>
internal sealed record TeamPointsByKind(PointsByKind Credited, int OpponentError, int Unattributed);

/// <summary>A set as it was played: each active rally in order, by the side that won it.</summary>
internal sealed record SetStats(int PointsA, int PointsB, ImmutableArray<TeamSide> Rallies);

/// <summary>A side of a finished match. <c>Rotations</c> is <c>null</c> with the rotation of the team off.</summary>
internal sealed record TeamMatchStats(
    int Points,
    int LongestRun,
    RallyTally Serve,
    RallyTally Reception,
    ImmutableArray<RotationTally>? Rotations,
    TeamPointsByKind? PointsByKind);

/// <summary>
/// A member of a team of the match. <c>Serves</c> is known only with the rotation of the team on, and
/// the libero never serves.
/// </summary>
internal sealed record MemberMatchStats(
    string MemberId,
    TeamSide Side,
    bool OnCourt,
    int PlusMinus,
    int? Serves,
    int? ServePointsWon,
    PointsByKind? PointsByKind);

/// <summary>
/// Port of <c>MatchStats</c> (R105 S2): the general data of one finished match, never recorded. Only ids
/// and integers, in the key order of the TypeScript contract.
/// </summary>
internal sealed record MatchStats(
    string MatchId,
    TeamSide? Winner,
    ImmutableArray<SetStats> Sets,
    BySide<TeamMatchStats> Teams,
    ImmutableArray<MemberMatchStats> Members);

/// <summary>
/// The points the team of a member won while the member stood on the court, and how many of them have an answer
/// to "De quem foi?", an error of the opponent too: the coverage of the question (R105 S4). Both 0 with "Pontos
/// individuais" off.
/// </summary>
internal sealed record CourtCoverage(int TeamPointsOnCourt, int AttributedTeamPointsOnCourt)
{
    public static readonly CourtCoverage None = new(0, 0);
}

/// <summary>The line of a member in a finished match and the coverage of "De quem foi?" while on the court.</summary>
internal sealed record MemberMatchDetail(MemberMatchStats Line, CourtCoverage Coverage);
