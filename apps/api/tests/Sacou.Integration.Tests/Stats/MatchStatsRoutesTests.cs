using System.Net;
using System.Text.Json.Nodes;
using Sacou.Integration.Tests.Groups;
using Sacou.Integration.Tests.Matches;
using Sacou.Integration.Tests.Sessions;
using Xunit;
using A = Sacou.Integration.Tests.Groups.GroupActor;

namespace Sacou.Integration.Tests.Stats;

/// <summary>
/// Criteria 11 and 15 to 18 of R105 S2: <c>GET .../matches/{matchId}/stats</c> on the real API and a real Postgres. The
/// numbers of a match worked out by hand, only the caller's own line, the same access as the summary of the round, and
/// one 404 for an open match, a match of another round and a guessed id.
/// </summary>
public sealed class MatchStatsRoutesTests(IntegrationDatabase database) : IAsyncLifetime
{
    private const string IndividualPointsOn = """{"settings":{"schemaVersion":1,"mvp":{"individualPoints":true}}}""";
    private const string MatchNotFound = "stats.match-not-found";

    /// <summary>Keys of a level, a grade, the hidden rating or a note of the admin: none may be in the answer.</summary>
    private static readonly string[] ForbiddenKeys = ["mu", "sigma", "rating", "ordinal", "level", "note", "seed", "name", "nickname"];

    private readonly ApiWithDatabase api = new(database);

    public async ValueTask InitializeAsync() => await api.MigrateAsync();

    public async ValueTask DisposeAsync() => await api.DisposeAsync();

    /// <summary>
    /// a serves first and the points go a, a, b, a, then a manual end for a; the first point is an attack of the admin.
    /// a served 3 rallies and won 2, received 1 and won it; b served 1 and lost it. Of the six kinds of a, 1 attack and
    /// 2 without an author; of b, 1 without an author. Each caller gets only their own line.
    /// </summary>
    [Fact]
    public async Task AMatch_IsTheNumbersWorkedOutByHand_WithOnlyTheCallersLine()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        _ = await SettingsCalls.PatchAsync(world, world.GroupPath, IndividualPointsOn);
        var round = await RoundAsync(world);
        var phone = CourtPhone.New();
        var (admin, player) = (world.MemberIds[A.Admin], world.MemberIds[A.Player]);
        var started = phone.MatchStarted(admin, player);
        var first = phone.Point("a");
        var attack = phone.Envelope(
            "PointAttributed", $$"""{"matchId":"{{phone.MatchId}}","pointEventId":"{{EventIdOf(first)}}","kind":"attack","author":"{{admin}}"}""");
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone,
            [started, first, attack, phone.Point("a"), phone.Point("b"), phone.Point("a"), phone.ManualEnd("a")]);

        var report = await StatsCalls.MatchStatsAsync(world, A.Player, round, phone.MatchId);

        Assert.Equal(["matchId", "roundId", "modality", "winner", "individualPoints", "sets", "teams", "me"], report.Select(pair => pair.Key));
        Assert.Equal((phone.MatchId, round, "a", true), (report["matchId"]!.GetValue<Guid>(), report["roundId"]!.GetValue<string>(),
            report["winner"]!.GetValue<string>(), report["individualPoints"]!.GetValue<bool>()));
        Assert.Equal("""[{"pointsA":3,"pointsB":1,"rallies":["a","a","b","a"]}]""", report["sets"]!.ToJsonString());
        Assert.Equal(
            """{"points":3,"longestRun":2,"serve":{"rallies":3,"won":2},"reception":{"rallies":1,"won":1},"rotations":null,"pointsByKind":{"attack":1,"block":0,"ace":0,"other":0,"opponentError":0,"unattributed":2}}""",
            report["teams"]!["a"]!.ToJsonString());
        Assert.Equal(
            """{"points":1,"longestRun":1,"serve":{"rallies":1,"won":0},"reception":{"rallies":3,"won":1},"rotations":null,"pointsByKind":{"attack":0,"block":0,"ace":0,"other":0,"opponentError":0,"unattributed":1}}""",
            report["teams"]!["b"]!.ToJsonString());
        Assert.Equal(
            """{"side":"b","onCourt":true,"plusMinus":-2,"serves":null,"servePointsWon":null,"pointsByKind":{"attack":0,"block":0,"ace":0,"other":0}}""",
            report["me"]!.ToJsonString());
        Assert.DoesNotContain(admin.ToString(), report.ToJsonString(), StringComparison.OrdinalIgnoreCase);
        Assert.Empty(KeysOf(report).Intersect(ForbiddenKeys, StringComparer.OrdinalIgnoreCase));

        var own = await StatsCalls.MatchStatsAsync(world, A.Admin, round, phone.MatchId);
        Assert.Equal(
            """{"side":"a","onCourt":true,"plusMinus":2,"serves":null,"servePointsWon":null,"pointsByKind":{"attack":1,"block":0,"ace":0,"other":0}}""",
            own["me"]!.ToJsonString());
        Assert.Null((await StatsCalls.MatchStatsAsync(world, A.Scorekeeper, round, phone.MatchId))["me"]);
    }

    /// <summary>Criterion 15: with "Pontos individuais" off (the default), no <c>pointsByKind</c>, even with an attribution in the stream.</summary>
    [Fact]
    public async Task IndividualPointsOff_HasNoPointsByKind()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var round = await RoundAsync(world);
        var phone = CourtPhone.New();
        var admin = world.MemberIds[A.Admin];
        var started = phone.MatchStarted(admin, world.MemberIds[A.Player]);
        var point = phone.Point("a");
        var attack = phone.Envelope(
            "PointAttributed", $$"""{"matchId":"{{phone.MatchId}}","pointEventId":"{{EventIdOf(point)}}","kind":"attack","author":"{{admin}}"}""");
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone, [started, point, attack, phone.ManualEnd("a")]);

        var report = await StatsCalls.MatchStatsAsync(world, A.Admin, round, phone.MatchId);

        Assert.False(report["individualPoints"]!.GetValue<bool>());
        Assert.Null(report["teams"]!["a"]!["pointsByKind"]);
        Assert.Null(report["teams"]!["b"]!["pointsByKind"]);
        Assert.Null(report["me"]!["pointsByKind"]);
    }

    /// <summary>
    /// Criteria 17 and 18: an open match, a guessed id, a match of another round of the group and a round without a court
    /// are the same 404 <c>stats.match-not-found</c>; a round of another group is the 404 of the summary; whoever may not
    /// read the summary may not read the match (the same 404); no token is a 401.
    /// </summary>
    [Fact]
    public async Task OnlyAFinishedMatchOfTheRound_AndOnlyForMembers()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var round = await RoundAsync(world);
        var otherRound = await RoundAsync(world, days: 4);
        var empty = await RoundAsync(world, days: 5);
        var phone = CourtPhone.New();
        var (admin, player) = (world.MemberIds[A.Admin], world.MemberIds[A.Player]);
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone, [phone.MatchStarted(admin, player), phone.Point("a"), phone.ManualEnd("a")]);
        var finished = phone.MatchId;
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone, [phone.MatchStarted(admin, player), phone.Point("b")]);
        var open = phone.MatchId;
        var other = await GroupWorld.CreateAsync(api, client, "Outro racha");
        var foreignRound = await RoundAsync(other);

        var notFound = new List<string>();
        foreach (var (roundId, matchId) in new[] { (round, open), (round, Guid.NewGuid()), (otherRound, finished), (empty, finished) })
        {
            using var refused = await world.SendAsync(A.Player, HttpMethod.Get, StatsCalls.MatchStatsPath(world, roundId, matchId));
            Assert.Equal(HttpStatusCode.NotFound, refused.StatusCode);
            Assert.Equal(MatchNotFound, await RoundCalls.CodeAsync(refused));
            Assert.Equal("no-store", refused.Headers.CacheControl?.ToString());
            notFound.Add(await CourtCalls.ProblemWithoutTraceAsync(refused));
        }

        Assert.Single(notFound.Distinct(StringComparer.Ordinal));
        using var foreign = await world.SendAsync(A.Player, HttpMethod.Get, StatsCalls.MatchStatsPath(world, foreignRound, finished));
        Assert.Equal(CourtCalls.RoundNotFound, await RoundCalls.CodeAsync(foreign));
        foreach (var actor in new[] { A.Admin, A.CoAdmin, A.Scorekeeper, A.Player })
        {
            _ = await StatsCalls.MatchStatsAsync(world, actor, round, finished);
        }

        foreach (var outsider in new[] { A.NonMember, A.LeftMember, A.RemovedMember })
        {
            using var refused = await world.SendAsync(outsider, HttpMethod.Get, StatsCalls.MatchStatsPath(world, round, finished));
            using var summary = await world.SendAsync(outsider, HttpMethod.Get, StatsCalls.SummaryPath(world, round));
            Assert.Equal(HttpStatusCode.NotFound, refused.StatusCode);
            Assert.Equal(await CourtCalls.ProblemWithoutTraceAsync(summary), await CourtCalls.ProblemWithoutTraceAsync(refused));
        }

        using var anonymous = await world.SendAsync(A.Anonymous, HttpMethod.Get, StatsCalls.MatchStatsPath(world, round, finished));
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
    }

    private static IEnumerable<string> KeysOf(JsonNode? node) => node switch
    {
        JsonObject json => json.SelectMany(pair => KeysOf(pair.Value).Prepend(pair.Key)),
        JsonArray array => array.SelectMany(KeysOf),
        _ => [],
    };

    private static async Task<string> RoundAsync(GroupWorld world, int days = 3) =>
        (await RoundCalls.CreateAsync(world, RoundCalls.CreateBody(RoundCalls.FutureDate(days))))["roundId"]!.GetValue<string>();

    private static Guid EventIdOf(string envelope) => JsonNode.Parse(envelope)!["eventId"]!.GetValue<Guid>();
}
