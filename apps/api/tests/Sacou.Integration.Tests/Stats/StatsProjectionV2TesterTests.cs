using System.Net;
using System.Text.Json.Nodes;
using Npgsql;
using Sacou.Integration.Tests.Groups;
using Sacou.Integration.Tests.Matches;
using Sacou.Integration.Tests.Sessions;
using Xunit;
using A = Sacou.Integration.Tests.Groups.GroupActor;

namespace Sacou.Integration.Tests.Stats;

/// <summary>
/// R105 S4 extra checks, expected values worked out by hand: admin (team a) beats player (team b) 3-1 with nobody
/// answering "De quem foi?", both on court for the 4 rallies, rotation off. Admin: +2, 3 points on court, 0 attributed;
/// player: -2, 1 point on court, 0 attributed; nobody serves (rotation off).
/// </summary>
public sealed class StatsProjectionV2TesterTests(IntegrationDatabase database) : IAsyncLifetime
{
    private const string IndividualPointsOn = """{"settings":{"schemaVersion":1,"mvp":{"individualPoints":true}}}""";
    private const string CheckViolation = "23514";

    private readonly ApiWithDatabase api = new(database);

    public async ValueTask InitializeAsync() => await api.MigrateAsync();

    public async ValueTask DisposeAsync() => await api.DisposeAsync();

    [Fact]
    public async Task EachMemberExport_CarriesOnlyTheirOwnV2Numbers_AndMyMatchesShowsTheMatchBalance()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        _ = await SettingsCalls.PatchAsync(world, world.GroupPath, IndividualPointsOn);
        var date = RoundCalls.FutureDate();
        var round = (await RoundCalls.CreateAsync(world, RoundCalls.CreateBody(date)))["roundId"]!.GetValue<string>();
        var phone = CourtPhone.New();
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone,
        [
            phone.MatchStarted(world.MemberIds[A.Admin], world.MemberIds[A.Player]),
            phone.Point("a"), phone.Point("a"), phone.Point("a"), phone.Point("b"), phone.ManualEnd("a"),
        ]);

        var admin = await ExportEntryAsync(world, A.Admin);
        var player = await ExportEntryAsync(world, A.Player);

        Assert.Equal((2, 3, 0, 0, 0), Numbers(admin));
        Assert.Equal((-2, 1, 0, 0, 0), Numbers(player));
        Assert.Equal(2, (await StatsCalls.MyMatchesAsync(world, A.Admin, date[..4]))["matches"]![0]!["plusMinus"]!.GetValue<int>());
        Assert.Equal(-2, (await StatsCalls.MyMatchesAsync(world, A.Player, date[..4]))["matches"]![0]!["plusMinus"]!.GetValue<int>());
    }

    [Fact]
    public async Task TheDatabase_RefusesMoreServePointsThanServes_AndMoreAttributedThanTeamPoints()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var round = await CourtCalls.RoundAsync(world);
        var phone = CourtPhone.New();
        _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone,
            [phone.MatchStarted(world.MemberIds[A.Admin], world.MemberIds[A.Player]), phone.Point("a"), phone.ManualEnd("a")]);
        _ = await StatsCalls.SummaryAsync(world, A.Admin, round);

        await AssertRefusedAsync("UPDATE stats.round_member_stats SET serves = 1, serve_points_won = 2 WHERE round_id = @id", round);
        await AssertRefusedAsync("UPDATE stats.round_member_stats SET team_points_on_court = 1, attributed_team_points_on_court = 2 WHERE round_id = @id", round);
        await AssertRefusedAsync("UPDATE stats.round_member_stats SET serves = -1, serve_points_won = -1 WHERE round_id = @id", round);
    }

    private static (int PlusMinus, int OnCourt, int Attributed, int Serves, int ServePointsWon) Numbers(JsonObject entry) =>
        (entry["plusMinus"]!.GetValue<int>(), entry["teamPointsOnCourt"]!.GetValue<int>(), entry["attributedTeamPointsOnCourt"]!.GetValue<int>(),
            entry["serves"]!.GetValue<int>(), entry["servePointsWon"]!.GetValue<int>());

    private static async Task<JsonObject> ExportEntryAsync(GroupWorld world, A actor)
    {
        using var response = await world.SendAsync(actor, HttpMethod.Get, "/v1/me/export");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var text = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return Assert.Single(JsonNode.Parse(text)!["stats"]!.AsArray())!.AsObject();
    }

    private async Task AssertRefusedAsync(string sql, string round)
    {
        await using var connection = new NpgsqlConnection(api.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("id", Guid.Parse(round));
        var refused = await Assert.ThrowsAsync<PostgresException>(() => command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken));
        Assert.Equal(CheckViolation, refused.SqlState);
    }
}
