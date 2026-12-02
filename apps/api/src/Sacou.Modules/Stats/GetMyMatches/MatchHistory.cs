using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Matches.Contracts;
using Sacou.Modules.Stats.GetRoundSummary;
using Sacou.Modules.Stats.Projections;

namespace Sacou.Modules.Stats.GetMyMatches;

/// <summary>One membership of the person with the fresh rounds of its group, earliest first.</summary>
internal sealed record MembershipHistory(UserMembership Membership, IReadOnlyList<RoundProjection> Rounds);

/// <summary>
/// The person's finished matches of a season (R105 S1), a pure function of the fresh projections: only rounds that
/// count (scheduled, with a stream) whose local date is in the season, and only matches with the member in a team.
/// Most recent round first (by its start, then by its id), and within a round the last match to end first.
/// </summary>
internal static class MatchHistory
{
    public static IReadOnlyList<MyMatchReport> Of(IReadOnlyList<MembershipHistory> memberships, int year)
    {
        ArgumentNullException.ThrowIfNull(memberships);
        return [.. memberships
            .SelectMany(history => InSeason(history.Rounds, year).Select(round => (history.Membership, Round: round)))
            .OrderByDescending(played => played.Round.Facts.StartsAt.UtcTicks)
            .ThenByDescending(played => played.Round.Facts.RoundId.ToString("D"), StringComparer.Ordinal)
            .SelectMany(played => MatchesOf(played.Membership, played.Round))];
    }

    private static IEnumerable<RoundProjection> InSeason(IEnumerable<RoundProjection> rounds, int year) =>
        rounds.Where(round => round.Counts && round.Facts.LocalDate.Year == year);

    private static IEnumerable<MyMatchReport> MatchesOf(UserMembership membership, RoundProjection round) =>
        round.Summary.FinishedMatches
            .Reverse()
            .Select(match => LineOf(membership, round, match))
            .OfType<MyMatchReport>();

    private static MyMatchReport? LineOf(UserMembership membership, RoundProjection round, FinishedMatchSummary match)
    {
        if (SideOf(match, membership.MemberId) is not { } side)
        {
            return null;
        }

        var isA = side == CourtSide.A;
        return new MyMatchReport(
            membership.GroupId,
            membership.Active ? membership.GroupName : null,
            round.Facts.RoundId,
            match.MatchId,
            round.Facts.StartsAt,
            round.Facts.LocalDate,
            RoundSummaryReport.SideOf(side),
            isA ? match.PointsA : match.PointsB,
            isA ? match.PointsB : match.PointsA,
            ResultOf(match.Winner, side),
            (isA ? match.OnCourtA : match.OnCourtB).Contains(membership.MemberId),
            PlusMinusOf(match, membership.MemberId),
            CanOpen: membership.Active);
    }

    /// <summary>The +/− of the member in the match; null while the round still has a summary older than R105 S4.</summary>
    private static int? PlusMinusOf(FinishedMatchSummary match, Guid memberId) =>
        match.Members?.FirstOrDefault(member => member.MemberId == memberId)?.PlusMinus;

    private static CourtSide? SideOf(FinishedMatchSummary match, Guid memberId) =>
        match.TeamA.Contains(memberId) ? CourtSide.A
        : match.TeamB.Contains(memberId) ? CourtSide.B
        : null;

    private static MyMatchResult ResultOf(CourtSide? winner, CourtSide side) =>
        winner is not { } known ? MyMatchResult.Undecided
        : known == side ? MyMatchResult.Win
        : MyMatchResult.Loss;
}
