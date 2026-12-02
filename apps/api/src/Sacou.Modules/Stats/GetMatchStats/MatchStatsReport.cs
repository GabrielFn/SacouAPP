using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Matches.Contracts;
using Sacou.Modules.Sessions.Contracts;
using Sacou.Modules.Stats.GetRoundSummary;

namespace Sacou.Modules.Stats.GetMatchStats;

/// <summary>
/// The general data of one finished match (R105 S2, screen "Partida"): only ids, codes and integers, never a name, a
/// level, a grade nor a value of the hidden rating. Of the members, only the caller's own line goes (<see cref="Me"/>,
/// question 310), null when the caller was in neither team. <see cref="IndividualPoints"/> says whether "Pontos
/// individuais" was on in the round: off, every <c>pointsByKind</c> is null.
/// </summary>
internal sealed record MatchStatsReport(
    Guid MatchId,
    Guid RoundId,
    string Modality,
    SummarySide? Winner,
    bool IndividualPoints,
    IReadOnlyList<MatchSetReport> Sets,
    MatchTeamsReport Teams,
    MatchMemberReport? Me)
{
    public static MatchStatsReport From(RoundFacts round, MatchStatsSummary match, Guid memberId)
    {
        ArgumentNullException.ThrowIfNull(round);
        ArgumentNullException.ThrowIfNull(match);
        var me = match.Members.FirstOrDefault(member => member.MemberId == memberId);
        return new MatchStatsReport(
            match.MatchId,
            round.RoundId,
            GameModalities.CodeOf(round.Summary.Modality),
            RoundSummaryReport.SideOf(match.Winner),
            round.Summary.IndividualPoints,
            [.. match.Sets.Select(set => new MatchSetReport(set.PointsA, set.PointsB, [.. set.Rallies.Select(RoundSummaryReport.SideOf)]))],
            new MatchTeamsReport(MatchTeamReport.From(match.A), MatchTeamReport.From(match.B)),
            me is null ? null : MatchMemberReport.From(me));
    }
}

/// <summary>A set with an active rally: its points and the side ("a" or "b") that won each rally, in order.</summary>
internal sealed record MatchSetReport(int PointsA, int PointsB, IReadOnlyList<SummarySide> Rallies);

internal sealed record MatchTeamsReport(MatchTeamReport A, MatchTeamReport B);

/// <summary>Rallies played serving, receiving or in a rotation, and how many the team won.</summary>
internal sealed record MatchTallyReport(int Rallies, int Won);

/// <summary>A rotation of the team by the zone of its setter (<c>setterZone</c>).</summary>
internal sealed record MatchRotationReport(int Index, int Rallies, int Won);

/// <summary>"De onde vieram os pontos": the six add up to the points of the team, in the key order of the engine.</summary>
internal sealed record MatchTeamPointsReport(int Attack, int Block, int Ace, int Other, int OpponentError, int Unattributed);

/// <summary>A member's own points by "De quem foi?" (an error of the opponent has no author).</summary>
internal sealed record MatchMemberPointsReport(int Attack, int Block, int Ace, int Other);

/// <summary>A side of the match: <see cref="Rotations"/> null with its rotation off, <see cref="PointsByKind"/> null with "Pontos individuais" off.</summary>
internal sealed record MatchTeamReport(
    int Points,
    int LongestRun,
    MatchTallyReport Serve,
    MatchTallyReport Reception,
    IReadOnlyList<MatchRotationReport>? Rotations,
    MatchTeamPointsReport? PointsByKind)
{
    public static MatchTeamReport From(TeamPlaySummary team)
    {
        ArgumentNullException.ThrowIfNull(team);
        return new MatchTeamReport(
            team.Points,
            team.LongestRun,
            new MatchTallyReport(team.Serve.Rallies, team.Serve.Won),
            new MatchTallyReport(team.Reception.Rallies, team.Reception.Won),
            team.Rotations is { } rotations ? [.. rotations.Select(rotation => new MatchRotationReport(rotation.Index, rotation.Rallies, rotation.Won))] : null,
            team.PointsByKind is { } kinds
                ? new MatchTeamPointsReport(kinds.Attack, kinds.Block, kinds.Ace, kinds.Other, kinds.OpponentError, kinds.Unattributed)
                : null);
    }
}

/// <summary>
/// The caller's own line (for "Você nesta partida", R105 S3): the side they started in, whether they stood on the court
/// in a rally, their balance, and their serve only with the rotation of their team on.
/// </summary>
internal sealed record MatchMemberReport(
    SummarySide Side,
    bool OnCourt,
    int PlusMinus,
    int? Serves,
    int? ServePointsWon,
    MatchMemberPointsReport? PointsByKind)
{
    public static MatchMemberReport From(MemberPlaySummary member)
    {
        ArgumentNullException.ThrowIfNull(member);
        return new MatchMemberReport(
            RoundSummaryReport.SideOf(member.Side),
            member.OnCourt,
            member.PlusMinus,
            member.Serves,
            member.ServePointsWon,
            member.PointsByKind is { } kinds ? new MatchMemberPointsReport(kinds.Attack, kinds.Block, kinds.Ace, kinds.Other) : null);
    }
}
