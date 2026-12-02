using System.Globalization;
using System.Text.Json.Nodes;

namespace Sacou.DevSeed;

/// <summary>What a played match looks like: who played, the final score of the single set and how much of it was attributed.</summary>
internal sealed record MatchPlan(
    IReadOnlyList<Guid> TeamA,
    IReadOnlyList<Guid> TeamB,
    int PointsA,
    int PointsB,
    bool AttributePoints,
    bool WithRotation = false);

/// <summary>
/// Writes one court stream as the scorekeeper's phone does: envelopes of <c>MatchStarted</c>, <c>PointScored</c>,
/// <c>PointAttributed</c>, <c>SetEnded</c> and <c>MatchEnded</c>, one batch per match. The point kinds and authors
/// follow a fixed pattern, so a run is always the same.
/// </summary>
internal sealed class CourtScribe(Guid courtSessionId)
{
    private const int PointsToWin = 25;
    private const int TieBreakPoints = 15;
    private const int WinMargin = 2;
    private const int LineupSize = 6;
    private const int SetterZone = 1;
    private const string FiveOneSystem = "5x1";
    private const int SkippedEvery = 4;
    private const int OpponentErrorEvery = 9;
    private static readonly string[] AuthoredKinds = ["attack", "attack", "block", "attack", "other"];

    private readonly Guid deviceId = Guid.NewGuid();
    private long nextSequence = 1;

    public Guid CourtSessionId { get; } = courtSessionId;

    /// <summary>The whole body of the write for one match: ready to post.</summary>
    public string Match(MatchPlan plan)
    {
        ArgumentNullException.ThrowIfNull(plan);
        var matchId = Guid.NewGuid();
        List<string> envelopes = [Envelope("MatchStarted", MatchStarted(matchId, plan))];
        var scoredA = 0;
        var scoredB = 0;
        for (var rally = 0; scoredA < plan.PointsA || scoredB < plan.PointsB; rally++)
        {
            var aScores = ShouldTeamAScore(scoredA, scoredB, plan);
            var team = aScores ? "a" : "b";
            var members = (aScores ? plan.TeamA : plan.TeamB).Take(LineupSize).ToArray();
            scoredA += aScores ? 1 : 0;
            scoredB += aScores ? 0 : 1;
            var pointId = Guid.NewGuid();
            envelopes.Add(Envelope(pointId, "PointScored", $$"""{"matchId":"{{matchId}}","setNumber":1,"team":"{{team}}"}"""));
            if (plan.AttributePoints && rally % SkippedEvery != SkippedEvery - 1)
            {
                envelopes.Add(Envelope("PointAttributed", Attribution(matchId, pointId, members, rally)));
            }
        }

        var winner = plan.PointsA > plan.PointsB ? "a" : "b";
        envelopes.Add(Envelope("SetEnded", $$"""{"matchId":"{{matchId}}","nextSet":null,"setNumber":1,"winner":"{{winner}}"}"""));
        envelopes.Add(Envelope("MatchEnded", $$"""{"endReason":"sets-won","matchId":"{{matchId}}","winner":"{{winner}}"}"""));
        return $$"""{"events":[{{string.Join(',', envelopes)}}]}""";
    }

    /// <summary>The team that is behind in its share of the plan scores next, so the score climbs side by side.</summary>
    private static bool ShouldTeamAScore(int scoredA, int scoredB, MatchPlan plan)
    {
        if (scoredA >= plan.PointsA)
        {
            return false;
        }

        if (scoredB >= plan.PointsB)
        {
            return true;
        }

        var aWins = plan.PointsA > plan.PointsB;
        var lastOfTheWinner = aWins ? plan.PointsA - scoredA == 1 : plan.PointsB - scoredB == 1;
        return lastOfTheWinner ? !aWins : scoredA * plan.PointsB <= scoredB * plan.PointsA;
    }

    private static string Attribution(Guid matchId, Guid pointId, Guid[] members, int rally)
    {
        var opponentError = rally % OpponentErrorEvery == OpponentErrorEvery - 1;
        var author = opponentError ? "null" : JsonValue.Create(members[(rally * rally + rally / 3) % members.Length]).ToJsonString();
        var kind = opponentError ? "opponent-error" : AuthoredKinds[rally % AuthoredKinds.Length];
        return $$"""{"author":{{author}},"kind":"{{kind}}","matchId":"{{matchId}}","pointEventId":"{{pointId}}"}""";
    }

    private static string MatchStarted(Guid matchId, MatchPlan plan) => new JsonObject
    {
        ["firstServer"] = "a",
        ["formationsVersion"] = 1,
        ["matchId"] = matchId,
        ["queue"] = new JsonObject { ["players"] = new JsonArray(), ["teams"] = new JsonArray() },
        ["rotations"] = new JsonObject
        {
            ["a"] = plan.WithRotation ? Rotation(plan.TeamA) : null,
            ["b"] = plan.WithRotation ? Rotation(plan.TeamB) : null,
        },
        ["scoring"] = new JsonObject { ["bestOf"] = 1, ["pointsPerSet"] = PointsToWin, ["tieBreakPoints"] = TieBreakPoints, ["winMargin"] = WinMargin },
        ["teams"] = new JsonObject
        {
            ["a"] = new JsonObject { ["memberIds"] = Ids(plan.TeamA) },
            ["b"] = new JsonObject { ["memberIds"] = Ids(plan.TeamB) },
        },
        ["rulesVersion"] = 1,
    }.ToJsonString();

    /// <summary>The first six start on court (setter in zone 1), the rest wait on the bench, as the app sends it.</summary>
    private static JsonObject Rotation(IReadOnlyList<Guid> team) => new()
    {
        ["bench"] = Ids(team.Skip(LineupSize)),
        ["libero"] = null,
        ["lineup"] = Ids(team.Take(LineupSize)),
        ["setterZone"] = SetterZone,
        ["system"] = FiveOneSystem,
    };

    private static JsonArray Ids(IEnumerable<Guid> ids) => new([.. ids.Select(id => (JsonNode)JsonValue.Create(id))]);

    private string Envelope(string type, string payload) => Envelope(Guid.NewGuid(), type, payload);

    private string Envelope(Guid eventId, string type, string payload) =>
        string.Create(CultureInfo.InvariantCulture,
            $$"""{"eventId":"{{eventId}}","courtSessionId":"{{CourtSessionId}}","deviceId":"{{deviceId}}","batch":1,"sequence":{{nextSequence++}},"payload":{{payload.Trim()}},"schemaVersion":1,"type":"{{type}}"}""");
}
