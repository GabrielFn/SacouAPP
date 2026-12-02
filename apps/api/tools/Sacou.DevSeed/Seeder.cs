using System.Globalization;
using System.Text.Json.Nodes;

namespace Sacou.DevSeed;

/// <summary>
/// The scenario of the emulator checks, written through the real routes as the tester's account:
/// "Vôlei de Quinta" (admin, individual points and rotation on, 12 guests, one closed round with two finished matches),
/// "Racha do Domingo" (individual points and rotation off, one finished match) and, in the first group, an open round
/// today with everyone present and the teams drawn and published, ready to start a match.
/// </summary>
internal sealed class Seeder(SeedApi api, string subject, TextWriter output)
{
    public const string MainGroupName = "Vôlei de Quinta";
    public const string SecondGroupName = "Racha do Domingo";

    private const int TeamSize = 6;
    private const int SmallTeamSize = 4;
    private const string SaoPauloOffsetHours = "-3";
    private const int ClosedRoundStartsInMinutes = 5;
    private const int OpenRoundStartsInHours = 2;

    private static readonly string[] MainNicknames =
        ["Léo", "Duda", "Gui", "Bia", "Pedrão", "Tati", "Rafa", "Jú", "Careca", "Mari", "Dudu", "Lipe"];

    private static readonly string[] SecondNicknames = ["Fê", "Caio", "Nanda", "Beto", "Thaís", "Vini", "Gabi", "Marcão"];

    /// <summary>Signs the account in (the app does it on its first screen), then looks for the main group by name.</summary>
    public async Task<bool> AlreadySeededAsync()
    {
        _ = await api.SendAsync(subject, HttpMethod.Post, "/v1/me");
        var groups = await api.SendAsync(subject, HttpMethod.Get, "/v1/groups") as JsonArray;
        return groups?.Any(group => group?["name"]?.GetValue<string>() == MainGroupName) == true;
    }

    public async Task RunAsync()
    {
        await SeedMainGroupAsync();
        await SeedSecondGroupAsync();
        output.WriteLine("seed: done");
    }

    private async Task SeedMainGroupAsync()
    {
        var group = await CreateGroupAsync(MainGroupName);
        await PatchSettingsAsync(group, """{"attendance":{"enabled":true,"capacityLimited":true,"capacity":20,"waitlistEnabled":true},"scoring":{"enabled":true},"draw":{"enabled":true,"balanceByLevel":true},"mvp":{"individualPoints":true},"rotation":{"enabled":true,"system":"5x1"}}""");
        var guests = await AddGuestsAsync(group, MainNicknames);
        var players = new List<Guid>([group.AdminMember, .. guests]);

        await PlayClosedRoundAsync(group, [
            // The account's member plays both; one guest waits on the bench in each match (team A of the first, team B of the second).
            new MatchPlan([.. players.Take(TeamSize + 1)], [.. players.Skip(TeamSize + 1).Take(TeamSize)], 25, 21, true, WithRotation: true),
            new MatchPlan([.. players.Take(TeamSize)], [.. players.Skip(TeamSize).Take(TeamSize + 1)], 17, 25, true, WithRotation: true),
        ]);
        await OpenRoundWithTeamsAsync(group, players);
        output.WriteLine("seed: group 1 ready (closed round with 2 matches, open round with teams)");
    }

    private async Task SeedSecondGroupAsync()
    {
        var group = await CreateGroupAsync(SecondGroupName);
        await PatchSettingsAsync(group, """{"scoring":{"enabled":true},"mvp":{"individualPoints":false},"rotation":{"enabled":false}}""");
        var guests = await AddGuestsAsync(group, SecondNicknames);
        var players = new List<Guid>([group.AdminMember, .. guests]);
        await PlayClosedRoundAsync(group, [
            new MatchPlan([.. players.Take(SmallTeamSize)], [.. players.Skip(SmallTeamSize).Take(SmallTeamSize)], 25, 18, false),
        ]);
        output.WriteLine("seed: group 2 ready (closed round with 1 match)");
    }

    private async Task<SeedGroup> CreateGroupAsync(string name)
    {
        var body = await api.SendAsync(subject, HttpMethod.Post, "/v1/groups", new JsonObject { ["name"] = name }.ToJsonString());
        return new SeedGroup(body!["groupId"]!.GetValue<Guid>(), body["memberId"]!.GetValue<Guid>());
    }

    private async Task PatchSettingsAsync(SeedGroup group, string leaves)
    {
        var settings = "{\"settings\":{\"schemaVersion\":1," + leaves.Trim()[1..^1] + "}}";
        _ = await api.SendAsync(subject, HttpMethod.Patch, $"{group.Path}/settings", settings);
    }

    private async Task<IReadOnlyList<Guid>> AddGuestsAsync(SeedGroup group, IEnumerable<string> nicknames)
    {
        List<Guid> members = [];
        foreach (var nickname in nicknames)
        {
            var body = new JsonObject { ["requestId"] = Guid.NewGuid(), ["name"] = nickname }.ToJsonString();
            var created = await api.SendAsync(subject, HttpMethod.Post, $"{group.Path}/guests", body);
            members.Add(created!["memberId"]!.GetValue<Guid>());
        }

        return members;
    }

    /// <summary>
    /// A round that is played and closed: made for a few minutes ahead (a round in the past cannot be created), then the
    /// clock moves just past its start so the court accepts the writes, one match per write, and the round is closed.
    /// </summary>
    private async Task PlayClosedRoundAsync(SeedGroup group, IReadOnlyList<MatchPlan> matches)
    {
        try
        {
            var start = DateTimeOffset.UtcNow.AddMinutes(ClosedRoundStartsInMinutes);
            var round = await CreateRoundAsync(group, LocalDate(start), LocalTime(start));
            var created = await api.SendAsync(subject, HttpMethod.Get, round.Path);
            api.Clock.SetNow(created!["startsAt"]!.GetValue<DateTimeOffset>().AddMinutes(1));
            var scribe = new CourtScribe(Guid.NewGuid());
            foreach (var match in matches)
            {
                _ = await api.SendAsync(subject, HttpMethod.Post, $"{round.Path}/court-sessions/{scribe.CourtSessionId}/events", scribe.Match(match));
            }

            _ = await api.SendAsync(subject, HttpMethod.Post, $"{round.Path}/close");
        }
        finally
        {
            api.Clock.Reset();
        }
    }

    /// <summary>Today, a couple of hours from now: everyone confirmed, the teams drawn and published.</summary>
    private async Task OpenRoundWithTeamsAsync(SeedGroup group, IReadOnlyList<Guid> players)
    {
        var start = DateTimeOffset.UtcNow.AddHours(OpenRoundStartsInHours);
        var round = await CreateRoundAsync(group, LocalDate(start), LocalTime(start));
        foreach (var member in players)
        {
            _ = await api.SendAsync(subject, HttpMethod.Put, $"{round.Path}/attendance/{member}", """{"response":"going"}""");
        }

        var draw = await api.SendAsync(subject, HttpMethod.Post, $"{round.Path}/draw", "{}");
        var teams = new JsonArray([.. draw!["teams"]!.AsArray().Select(team => (JsonNode)MemberIds(team!["members"]!))]);
        var publish = new JsonObject { ["teams"] = teams, ["reserves"] = MemberIds(draw["reserves"]!) };
        _ = await api.SendAsync(subject, HttpMethod.Put, $"{round.Path}/teams", publish.ToJsonString());
    }

    private static JsonArray MemberIds(JsonNode people) =>
        new([.. people.AsArray().Select(person => (JsonNode)JsonValue.Create(person!["memberId"]!.GetValue<Guid>()))]);

    private async Task<SeedRound> CreateRoundAsync(SeedGroup group, string localDate, string localTime)
    {
        var body = new JsonObject
        {
            ["localDate"] = localDate,
            ["localTime"] = localTime,
            ["venue"] = "Quadra 3",
            ["repeatWeekly"] = false,
        };
        var created = await api.SendAsync(subject, HttpMethod.Post, $"{group.Path}/rounds", body.ToJsonString());
        return new SeedRound($"{group.Path}/rounds/{created!["roundId"]!.GetValue<Guid>()}");
    }

    private static string LocalTime(DateTimeOffset instant) =>
        instant.ToOffset(TimeSpan.FromHours(int.Parse(SaoPauloOffsetHours, CultureInfo.InvariantCulture)))
            .ToString("HH:mm", CultureInfo.InvariantCulture);

    private static string LocalDate(DateTimeOffset instant) =>
        instant.ToOffset(TimeSpan.FromHours(int.Parse(SaoPauloOffsetHours, CultureInfo.InvariantCulture)))
            .ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private sealed record SeedGroup(Guid Id, Guid AdminMember)
    {
        public string Path => $"/v1/groups/{Id}";
    }

    private sealed record SeedRound(string Path);
}
