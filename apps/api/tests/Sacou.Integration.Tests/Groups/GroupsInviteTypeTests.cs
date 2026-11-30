using System.Net;
using System.Text.Json.Nodes;
using Npgsql;
using Sacou.Integration.Tests.Sessions;
using Xunit;
using A = Sacou.Integration.Tests.Groups.GroupActor;

namespace Sacou.Integration.Tests.Groups;

/// <summary>
/// E6.12, S7 (ADR 0090), on the real API and a real Postgres: the optional <c>memberType</c> of a new invite, who may
/// make a mensalista link, the type whoever accepts gets, and the links made before the column, which stay avulso.
/// Every group here has mensalistas on, but the one that checks the refusal with them off (ADR 0090, D3a).
/// </summary>
public sealed class GroupsInviteTypeTests(IntegrationDatabase database) : IAsyncLifetime
{
    private const int Rounds = 3;

    private readonly ApiWithDatabase api = new(database);

    public async ValueTask InitializeAsync() => await api.MigrateAsync();

    public async ValueTask DisposeAsync() => await api.DisposeAsync();

    /// <summary>Criterion 39: no body, an empty object and <c>dropIn</c> make an avulso link; <c>regular</c> a mensalista one.</summary>
    [Theory]
    [InlineData(null, "dropIn", "drop_in")]
    [InlineData("{}", "dropIn", "drop_in")]
    [InlineData("""{"memberType":"dropIn"}""", "dropIn", "drop_in")]
    [InlineData("""{"memberType":"regular"}""", "regular", "regular")]
    public async Task Create_AnswersAndStoresTheType(string? body, string answered, string stored)
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);

        using var created = await world.SendAsync(A.Admin, HttpMethod.Post, world.InvitesPath, body);
        var json = await JsonAsync(created, HttpStatusCode.Created);

        Assert.Equal(answered, json["memberType"]!.GetValue<string>());
        Assert.Equal(["expiresAt", "inviteId", "memberType", "token"], [.. json.Select(field => field.Key).Order(StringComparer.Ordinal)]);
        Assert.Equal(stored, await StoredTypeAsync(json["inviteId"]!.GetValue<Guid>()));
    }

    /// <summary>
    /// ADR 0039 reads enum text ignoring case, for every route: <c>"Regular"</c> is the same mensalista link (the
    /// deviation from criterion 40 is in ADR 0090).
    /// </summary>
    [Fact]
    public async Task Create_ReadsTheTypeIgnoringCase_LikeEveryEnum()
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);

        using var created = await world.SendAsync(A.CoAdmin, HttpMethod.Post, world.InvitesPath, """{"memberType":"Regular"}""");

        Assert.Equal("regular", (await JsonAsync(created, HttpStatusCode.Created))["memberType"]!.GetValue<string>());
    }

    /// <summary>Criterion 40: <c>null</c>, a number, an unknown value or another field is a 400, and no link is made.</summary>
    [Theory]
    [InlineData("""{"memberType":null}""")]
    [InlineData("""{"memberType":0}""")]
    [InlineData("""{"memberType":5}""")]
    [InlineData("""{"memberType":"guest"}""")]
    [InlineData("""{"memberType":"regular,dropIn"}""")]
    [InlineData("""{"memberType":"regular","role":"admin"}""")]
    [InlineData("""{"memberType":"regular","memberType":"dropIn"}""")]
    public async Task Create_RefusesAnythingButAKnownType(string body)
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);

        using var refused = await world.SendAsync(A.Admin, HttpMethod.Post, world.InvitesPath, body);

        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        Assert.Equal(1L, await ScalarAsync("SELECT count(*) FROM groups.invites WHERE group_id = @id", ("id", world.GroupId)));
    }

    /// <summary>By role: admin and co-admin make both types; scorekeeper and player neither; a non-member is not found.</summary>
    [Theory]
    [InlineData(A.Admin, "regular", HttpStatusCode.Created)]
    [InlineData(A.CoAdmin, "regular", HttpStatusCode.Created)]
    [InlineData(A.CoAdmin, "dropIn", HttpStatusCode.Created)]
    [InlineData(A.Scorekeeper, "regular", HttpStatusCode.Forbidden)]
    [InlineData(A.Player, "regular", HttpStatusCode.Forbidden)]
    [InlineData(A.Player, "dropIn", HttpStatusCode.Forbidden)]
    [InlineData(A.LeftMember, "regular", HttpStatusCode.NotFound)]
    [InlineData(A.NonMember, "regular", HttpStatusCode.NotFound)]
    [InlineData(A.OutsiderMember, "regular", HttpStatusCode.NotFound)]
    public async Task Create_ByRole(A actor, string type, HttpStatusCode expected)
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);

        using var response = await world.SendAsync(actor, HttpMethod.Post, world.InvitesPath, $$"""{"memberType":"{{type}}"}""");

        Assert.Equal(expected, response.StatusCode);
        Assert.Equal(expected == HttpStatusCode.Created ? 2L : 1L, await ScalarAsync("SELECT count(*) FROM groups.invites WHERE group_id = @id", ("id", world.GroupId)));
    }

    /// <summary>
    /// ADR 0090, D3a: with mensalistas off (the default of a new group) a mensalista link is a 409
    /// <c>groups.regulars-disabled</c> and nothing is written; the avulso link is still made.
    /// </summary>
    [Fact]
    public async Task Create_Regular_WithRegularsOff_IsAConflict()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);

        using var refused = await world.SendAsync(A.Admin, HttpMethod.Post, world.InvitesPath, """{"memberType":"regular"}""");
        using var dropIn = await world.SendAsync(A.Admin, HttpMethod.Post, world.InvitesPath, """{"memberType":"dropIn"}""");

        Assert.Equal((HttpStatusCode.Conflict, "groups.regulars-disabled"), (refused.StatusCode, await CodeAsync(refused)));
        Assert.Equal(HttpStatusCode.Created, dropIn.StatusCode);
        Assert.Equal(0L, await ScalarAsync("SELECT count(*) FROM groups.invites WHERE group_id = @id AND member_type = 'regular'", ("id", world.GroupId)));
    }

    /// <summary>Criterion 46 by HTTP: with a mensalista link open, whoever comes in through the round link is avulso.</summary>
    [Fact]
    public async Task RoundLink_WithARegularInviteOpen_JoinsAsDropIn()
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);
        _ = await CreateAsync(world, "regular");
        var (_, code) = await RoundLinkCalls.RoundAsync(world);

        var (status, body) = await RoundLinkCalls.AnswerAsync(world, A.NonMember, code);

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.True(body["joined"]!.GetValue<bool>());
        var member = (await RoundLinkCalls.MemberOfAsync(api.ConnectionString, world.GroupId, world.Users[A.NonMember]))!.Value;
        Assert.Equal(("player", "drop_in", "active"), (member.Role, member.Type, member.Status));
    }

    /// <summary>Criteria 42 to 45 through a mensalista link: new, back, already in and removed.</summary>
    [Fact]
    public async Task Accept_ThroughARegularLink()
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);
        var regular = await CreateAsync(world, "regular");

        var joined = await JsonAsync(await world.SendAsync(A.NonMember, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(regular.Token)), HttpStatusCode.Created);
        using var back = await world.SendAsync(A.LeftMember, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(regular.Token));
        using var again = await world.SendAsync(A.Player, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(regular.Token));
        using var removed = await world.SendAsync(A.RemovedMember, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(regular.Token));

        Assert.Equal(new MemberState("player", "regular", "active", false), await MemberRows.ReadAsync(api.ConnectionString, joined["memberId"]!.GetValue<Guid>()));
        Assert.Equal(HttpStatusCode.Created, back.StatusCode);
        Assert.Equal(new MemberState("player", "regular", "active", false), await MemberRows.ReadAsync(api.ConnectionString, world.MemberIds[A.LeftMember]));
        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        Assert.Equal(new MemberState("player", "drop_in", "active", false), await MemberRows.ReadAsync(api.ConnectionString, world.MemberIds[A.Player]));
        Assert.Equal((HttpStatusCode.Forbidden, "groups.member-removed"), (removed.StatusCode, await CodeAsync(removed)));
        Assert.Equal(2, (int)(await ScalarAsync("SELECT use_count FROM groups.invites WHERE id = @id", ("id", regular.Id)))!);
    }

    /// <summary>Criterion 44: a mensalista who opens an avulso link stays mensalista.</summary>
    [Fact]
    public async Task Accept_ActiveRegular_ThroughADropInLink_StaysRegular()
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);
        var (subject, memberId) = await world.AddPersonAsync(memberType: "regular");

        using var again = await world.SendAsAsync(subject, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(world.Invite.Token));

        Assert.Equal(HttpStatusCode.OK, again.StatusCode);
        Assert.Equal(new MemberState("player", "regular", "active", false), await MemberRows.ReadAsync(api.ConnectionString, memberId));
    }

    /// <summary>The list says each link's type, so "Links valendo" can show it.</summary>
    [Fact]
    public async Task List_ShowsEachType()
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);
        var regular = await CreateAsync(world, "regular");

        using var listed = await world.SendAsync(A.Admin, HttpMethod.Get, world.InvitesPath);
        var items = JsonNode.Parse(await listed.Content.ReadAsStringAsync(TestContext.Current.CancellationToken))!.AsArray();

        Assert.Equal(
            [(world.Invite.Id, "dropIn"), (regular.Id, "regular")],
            items.Select(item => (item!["inviteId"]!.GetValue<Guid>(), item["memberType"]!.GetValue<string>())).OrderBy(item => item.Item2, StringComparer.Ordinal));
    }

    /// <summary>
    /// Criterion 47: a row written without the column (as every link before the migration) is an avulso link and still
    /// works; the database refuses any other text.
    /// </summary>
    [Fact]
    public async Task OldLinks_AreDropIn_AndTheCheckRefusesOtherText()
    {
        using var client = api.CreateClient();
        var world = await RegularsWorldAsync(client);
        var hash = (byte[])(await ScalarAsync("SELECT token_hash FROM groups.invites WHERE id = @id", ("id", world.Invite.Id)))!;
        await ScalarAsync("DELETE FROM groups.invites WHERE id = @id", ("id", world.Invite.Id));
        await ScalarAsync(
            "INSERT INTO groups.invites (id, group_id, token_hash, created_by_member_id, created_at) VALUES (@id, @group, @hash, @by, now())",
            ("id", world.Invite.Id), ("group", world.GroupId), ("hash", hash), ("by", world.MemberIds[A.Admin]));

        var stored = await StoredTypeAsync(world.Invite.Id);
        var refused = await Record.ExceptionAsync(() => ScalarAsync("UPDATE groups.invites SET member_type = 'mensal' WHERE id = @id", ("id", world.Invite.Id)));
        var joined = await JsonAsync(await world.SendAsync(A.NonMember, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(world.Invite.Token)), HttpStatusCode.Created);

        Assert.Equal("drop_in", stored);
        Assert.Equal("23514", Assert.IsType<PostgresException>(refused).SqlState);
        Assert.Equal("drop_in", (await MemberRows.ReadAsync(api.ConnectionString, joined["memberId"]!.GetValue<Guid>())).MemberType);
    }

    /// <summary>One person opening a mensalista and an avulso link at once: one 201, one 200, the type of the first in.</summary>
    [Fact]
    public async Task SamePerson_TwoTypesAtOnce_JoinsOnce_WithTheWinnersType()
    {
        for (var round = 0; round < Rounds; round++)
        {
            using var client = api.CreateClient();
            var world = await RegularsWorldAsync(client);
            var regular = await CreateAsync(world, "regular");
            var (subject, user) = await world.RegisterPersonAsync();
            var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
            var racing = new[] { (regular.Token, "regular"), (world.Invite.Token, "drop_in") }.Select(async link =>
            {
                await gate.Task;
                using var response = await world.SendAsAsync(subject, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(link.Item1));
                return (response.StatusCode, Type: link.Item2);
            }).ToList();
            gate.SetResult();
            var answers = await Task.WhenAll(racing);

            var winner = Assert.Single(answers, answer => answer.StatusCode == HttpStatusCode.Created);
            Assert.Single(answers, answer => answer.StatusCode == HttpStatusCode.OK);
            Assert.Equal(
                winner.Type,
                await ScalarAsync("SELECT member_type FROM groups.members WHERE group_id = @id AND user_id = @user", ("id", world.GroupId), ("user", user)));
        }
    }

    /// <summary>A group with attendance and mensalistas on, written by the admin through the settings route.</summary>
    private async Task<GroupWorld> RegularsWorldAsync(HttpClient client)
    {
        var world = await GroupWorld.CreateAsync(api, client);
        await RoundCalls.ConfigureAttendanceAsync(world, regulars: true);
        return world;
    }

    private static async Task<CreatedInvite> CreateAsync(GroupWorld world, string type)
    {
        using var created = await world.SendAsync(A.Admin, HttpMethod.Post, world.InvitesPath, $$"""{"memberType":"{{type}}"}""");
        var json = await JsonAsync(created, HttpStatusCode.Created);
        return new CreatedInvite(json["inviteId"]!.GetValue<Guid>(), json["token"]!.GetValue<string>());
    }

    private static async Task<JsonObject> JsonAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        using (response)
        {
            Assert.Equal(expected, response.StatusCode);
            return JsonNode.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken))!.AsObject();
        }
    }

    private static async Task<string?> CodeAsync(HttpResponseMessage response)
    {
        var text = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
        return text.Length == 0 ? null : JsonNode.Parse(text)?.AsObject()["code"]?.GetValue<string>();
    }

    private async Task<string> StoredTypeAsync(Guid inviteId) =>
        (string)(await ScalarAsync("SELECT member_type FROM groups.invites WHERE id = @id", ("id", inviteId)))!;

    private async Task<object?> ScalarAsync(string sql, params (string Name, object Value)[] parameters)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var command = new NpgsqlCommand(sql, connection);
        foreach (var (name, value) in parameters)
        {
            command.Parameters.AddWithValue(name, value);
        }

        return await command.ExecuteScalarAsync(TestContext.Current.CancellationToken);
    }
}
