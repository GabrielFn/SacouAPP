using System.Net;
using System.Text.Json.Nodes;
using Sacou.Integration.Tests.Groups;
using Sacou.Integration.Tests.Matches;
using Sacou.Integration.Tests.Sessions;
using Xunit;
using A = Sacou.Integration.Tests.Groups.GroupActor;

namespace Sacou.Integration.Tests.Stats;

/// <summary>
/// Criteria 3 to 7 and 10 of R105 S1: <c>GET /v1/me/matches</c> on the real API and a real Postgres. Only the caller's
/// finished matches of the season, a correction on the next read, a group the person left, and nothing but ids, the
/// group name, dates and integers.
/// </summary>
public sealed class MyMatchesRoutesTests(IntegrationDatabase database) : IAsyncLifetime
{
    private readonly ApiWithDatabase api = new(database);

    public async ValueTask InitializeAsync() => await api.MigrateAsync();

    public async ValueTask DisposeAsync() => await api.DisposeAsync();

    /// <summary>
    /// A won 3–1, then a manual end without a winner and without a rally, then a match still open: the player (team b)
    /// sees the two finished ones, the last first, from their own side; someone in no match sees none.
    /// </summary>
    [Fact]
    public async Task FinishedMatches_AreTheCallers_FromTheirSide_LastFirst()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var (round, year) = await RoundAsync(world);
        var phone = CourtPhone.New();
        var (admin, player) = (world.MemberIds[A.Admin], world.MemberIds[A.Player]);
        string[] firstMatch =
        [
            phone.MatchStarted(admin, player), phone.Point("a"), phone.Point("a"), phone.Point("a"), phone.Point("b"), phone.ManualEnd("a"),
        ];
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone, firstMatch);
        var won = phone.MatchId;
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone, [phone.MatchStarted(admin, player), phone.ManualEnd()]);
        var undecided = phone.MatchId;
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone, [phone.MatchStarted(admin, player), phone.Point("a")]);

        var report = await StatsCalls.MyMatchesAsync(world, A.Player, year);

        Assert.Equal(["year", "matches"], report.Select(pair => pair.Key));
        var lines = report["matches"]!.AsArray();
        Assert.Equal([undecided, won], lines.Select(line => line!["matchId"]!.GetValue<Guid>()));
        var loss = lines[1]!.AsObject();
        Assert.Equal(
            ["groupId", "groupName", "roundId", "matchId", "startsAt", "localDate", "side", "pointsFor", "pointsAgainst", "result", "onCourt", "plusMinus", "canOpen"],
            loss.Select(pair => pair.Key));
        Assert.Equal(
            (world.GroupId, "Racha da matriz", round, "b", 1, 3, "loss", true, true),
            (loss["groupId"]!.GetValue<Guid>(), loss["groupName"]!.GetValue<string>(), loss["roundId"]!.GetValue<string>(),
                loss["side"]!.GetValue<string>(), loss["pointsFor"]!.GetValue<int>(), loss["pointsAgainst"]!.GetValue<int>(),
                loss["result"]!.GetValue<string>(), loss["onCourt"]!.GetValue<bool>(), loss["canOpen"]!.GetValue<bool>()));
        Assert.Equal(-2, loss["plusMinus"]!.GetValue<int>());
        Assert.StartsWith(year, loss["localDate"]!.GetValue<string>(), StringComparison.Ordinal);
        Assert.Equal(("undecided", 0, 0), (lines[0]!["result"]!.GetValue<string>(), lines[0]!["pointsFor"]!.GetValue<int>(), lines[0]!["pointsAgainst"]!.GetValue<int>()));
        Assert.Equal("win", (await StatsCalls.MyMatchesAsync(world, A.Admin, year))["matches"]![1]!["result"]!.GetValue<string>());
        Assert.Empty((await StatsCalls.MyMatchesAsync(world, A.CoAdmin, year))["matches"]!.AsArray());
    }

    /// <summary>Criterion 7: a revert to before the end, then another end, gives the new score and result on the next read.</summary>
    [Fact]
    public async Task ACorrection_ChangesTheLine_OnTheNextRead()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var (round, year) = await RoundAsync(world);
        var phone = CourtPhone.New();
        var started = phone.MatchStarted(world.MemberIds[A.Admin], world.MemberIds[A.Player]);
        var firstPoint = phone.Point("a");
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone,
            [started, firstPoint, phone.Point("a"), phone.ManualEnd("a")]);
        Assert.Equal("loss", Single(await StatsCalls.MyMatchesAsync(world, A.Player, year))["result"]!.GetValue<string>());

        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone,
            [phone.RevertedTo(EventIdOf(firstPoint)), phone.Point("b"), phone.Point("b"), phone.ManualEnd("b")]);
        var line = Single(await StatsCalls.MyMatchesAsync(world, A.Player, year));

        Assert.Equal(("win", 2, 1), (line["result"]!.GetValue<string>(), line["pointsFor"]!.GetValue<int>(), line["pointsAgainst"]!.GetValue<int>()));
    }

    /// <summary>
    /// R105 S4, criterion 28: a round whose stored projection is of version 1 (written here by hand: no line per member)
    /// is rebuilt by the next read to the current version, in its one row, and the line gets its +/− back.
    /// </summary>
    [Fact]
    public async Task AVersionOneProjection_IsRebuiltByTheNextRead_InOneRow()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var (round, year) = await RoundAsync(world);
        var phone = CourtPhone.New();
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone, Played(world, phone));
        Assert.Equal(-1, Single(await StatsCalls.MyMatchesAsync(world, A.Player, year))["plusMinus"]!.GetValue<int>());
        var roundId = ("id", (object)Guid.Parse(round));

        await CourtCalls.ExecuteAsync(api.ConnectionString,
            """
            UPDATE stats.round_projections
            SET projection_version = 1,
                summary = jsonb_set(summary, '{finishedMatches}',
                    (SELECT jsonb_agg(match - 'members') FROM jsonb_array_elements(summary->'finishedMatches') AS match))
            WHERE round_id = @id
            """, roundId);

        Assert.Equal(-1, Single(await StatsCalls.MyMatchesAsync(world, A.Player, year))["plusMinus"]!.GetValue<int>());
        Assert.Equal(1, await CourtCalls.CountAsync(api.ConnectionString,
            "SELECT count(*) FROM stats.round_projections WHERE round_id = @id AND projection_version = 2 AND summary->'finishedMatches'->0->'members' IS NOT NULL",
            Guid.Parse(round)));
    }

    /// <summary>Criterion 4: a canceled round gives no line; criterion 6: a year outside the seasons is a 400; no token is a 401.</summary>
    [Fact]
    public async Task CanceledRound_GivesNoLine_ABadYearIs400_AndNoTokenIs401()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var (round, year) = await RoundAsync(world);
        var phone = CourtPhone.New();
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone, Played(world, phone));
        using (var cancel = await world.SendAsync(A.Admin, HttpMethod.Post, RoundCalls.RoundPath(world, round) + "/cancel"))
        {
            Assert.True(cancel.IsSuccessStatusCode, await cancel.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        }

        Assert.Empty((await StatsCalls.MyMatchesAsync(world, A.Admin, year))["matches"]!.AsArray());
        foreach (var bad in new[] { "1999", "2101", "20x6", "-2026", "+2026" })
        {
            using var refused = await world.SendAsync(A.Player, HttpMethod.Get, $"{StatsCalls.MyMatchesPath}?year={Uri.EscapeDataString(bad)}");
            Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
            Assert.Equal("stats.year-invalid", await RoundCalls.CodeAsync(refused));
        }

        using var anonymous = await world.SendAsync(A.Anonymous, HttpMethod.Get, StatsCalls.MyMatchesPath);
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);
    }

    /// <summary>Criterion 5 (question 311): the match of a group the person left has no group name and does not open.</summary>
    [Fact]
    public async Task ALeftMember_SeesTheMatchWithoutTheGroupName_AndItDoesNotOpen()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var (round, year) = await RoundAsync(world);
        var phone = CourtPhone.New();
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone,
            [phone.MatchStarted(world.MemberIds[A.Admin], world.MemberIds[A.LeftMember]), phone.Point("a"), phone.ManualEnd("a")]);

        var line = Single(await StatsCalls.MyMatchesAsync(world, A.LeftMember, year));

        Assert.Equal(world.GroupId, line["groupId"]!.GetValue<Guid>());
        Assert.Null(line["groupName"]);
        Assert.False(line["canOpen"]!.GetValue<bool>());
        Assert.Equal("loss", line["result"]!.GetValue<string>());
    }

    private static string[] Played(GroupWorld world, CourtPhone phone) =>
        [phone.MatchStarted(world.MemberIds[A.Admin], world.MemberIds[A.Player]), phone.Point("a"), phone.ManualEnd("a")];

    private static JsonObject Single(JsonObject report) => Assert.Single(report["matches"]!.AsArray())!.AsObject();

    private static async Task<(string RoundId, string Year)> RoundAsync(GroupWorld world)
    {
        var date = RoundCalls.FutureDate();
        var round = (await RoundCalls.CreateAsync(world, RoundCalls.CreateBody(date)))["roundId"]!.GetValue<string>();
        return (round, date[..4]);
    }

    private static Guid EventIdOf(string envelope) => JsonNode.Parse(envelope)!["eventId"]!.GetValue<Guid>();
}
