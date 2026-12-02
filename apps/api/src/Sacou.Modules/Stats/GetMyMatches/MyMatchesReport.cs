using Sacou.Modules.Stats.GetRoundSummary;

namespace Sacou.Modules.Stats.GetMyMatches;

/// <summary>How a finished match went for the person: without a winner it is neither (ADR 0032).</summary>
internal enum MyMatchResult
{
    Win,
    Loss,
    Undecided,
}

/// <summary>
/// The person's own finished matches of a season (R105 S1): most recent first. Only ids, the name of a group the
/// person is still in, dates and integers: never another person's name, a level, a seed nor the admin's note.
/// </summary>
internal sealed record MyMatchesReport(int Year, IReadOnlyList<MyMatchReport> Matches);

/// <summary>
/// One match of the person. <see cref="Side"/> is the team they started in; <see cref="PointsFor"/> are that team's
/// rallies. <see cref="OnCourt"/> is false when they never stood on the court in a rally ("No banco").
/// <see cref="GroupName"/> is null and <see cref="CanOpen"/> false for a group the person left (question 311).
/// <see cref="PlusMinus"/> is the balance of the match (R105 S4): null only while its round is served from a summary
/// stored before <c>ProjectionVersion</c> 2.
/// </summary>
internal sealed record MyMatchReport(
    Guid GroupId,
    string? GroupName,
    Guid RoundId,
    Guid MatchId,
    DateTimeOffset StartsAt,
    DateOnly LocalDate,
    SummarySide Side,
    int PointsFor,
    int PointsAgainst,
    MyMatchResult Result,
    bool OnCourt,
    int? PlusMinus,
    bool CanOpen);
