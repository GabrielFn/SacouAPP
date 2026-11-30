using System.Net;
using System.Text.Json.Nodes;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Sacou.Integration.Tests.Matches;
using Sacou.Integration.Tests.Sessions;
using Sacou.Integration.Tests.Stats;
using Sacou.Integration.Tests.Notifications;
using Sacou.Modules.Groups.Contracts;
using Sacou.Modules.Notifications.Application;
using Sacou.Modules.Notifications.Contracts;
using Xunit;
using A = Sacou.Integration.Tests.Groups.GroupActor;
using N = Sacou.Integration.Tests.Notifications.NotificationCalls;

namespace Sacou.Integration.Tests.Groups;

/// <summary>
/// E6.10, S2 on the real API and a real Postgres: the round link, the notifications, the ceiling of groups, the deletion
/// blockers and the operator's panel ignore a deleted group; the card and the export keep the person's membership in it,
/// without its name. Also the writes that used to step around the group lock (the round link's entry, the settings and
/// the reports): they wait for the deletion and then write nothing.
/// </summary>
public sealed class GroupDeletionReachTests : IAsyncLifetime
{
    private const string GroupName = "Racha de Terça";
    private const string NotFound = "groups.group-not-found";
    private const string LinkInvalidText = "Link inválido ou desativado.";
    private const int MembershipCeiling = 100;
    private const int DeletedGroupMatches = 3;
    private const int LiveGroupMatches = 2;
    private const string VotingOn = """{"schemaVersion":1,"mvp":{"enabled":true,"voting":true}}""";

    private readonly RecordingPushGateway gateway = new();
    private readonly ApiWithDatabase api;

    public GroupDeletionReachTests(IntegrationDatabase database) => api = new ApiWithDatabase(database) { PushGateway = gateway };

    public async ValueTask InitializeAsync() => await api.MigrateAsync();

    public async ValueTask DisposeAsync() => await api.DisposeAsync();

    /// <summary>Criteria 20 and 21: the link of a deleted group's round is the invalid link, for a member and a stranger, and its page too.</summary>
    [Fact]
    public async Task RoundLink_OfADeletedGroup_IsTheInvalidLink()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var (_, code) = await RoundLinkCalls.RoundAsync(world);
        var (stranger, user) = await world.RegisterPersonAsync();
        await DeleteAsync(world);

        using var resolved = await world.SendAsync(A.Player, HttpMethod.Post, RoundLinkCalls.ResolvePath, RoundLinkCalls.ResolveBody(code));
        var resolvedBody = await RoundCalls.JsonAsync(resolved);
        var (status, answered) = await RoundLinkCalls.AnswerAsync(world, stranger, code);
        using var page = await client.GetAsync($"/r/{code}", TestContext.Current.CancellationToken);
        var html = await page.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);

        Assert.Equal((HttpStatusCode.NotFound, RoundLinkCalls.LinkInvalid), (resolved.StatusCode, RoundLinkCalls.Code(resolvedBody)));
        Assert.Null(resolvedBody["groupId"]);
        Assert.Null(resolvedBody["roundId"]);
        Assert.Equal((HttpStatusCode.NotFound, RoundLinkCalls.LinkInvalid), (status, RoundLinkCalls.Code(answered)));
        Assert.Null(await RoundLinkCalls.MemberOfAsync(api.ConnectionString, world.GroupId, user));
        Assert.Contains(LinkInvalidText, html, StringComparison.Ordinal);
        Assert.DoesNotContain(GroupName, html, StringComparison.Ordinal);
    }

    /// <summary>Criterion 9 for the round link: an entry that waited for the deletion's lock joins nobody and answers nothing.</summary>
    [Fact]
    public async Task RoundLinkEntry_ThatWaitedForTheDeletion_JoinsNobody()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var (round, code) = await RoundLinkCalls.RoundAsync(world);
        var (stranger, user) = await world.RegisterPersonAsync();
        await using var holder = await MemberRows.OpenAsync(api.ConnectionString);
        await using var transaction = await holder.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await GroupLock.HoldAsync(holder, world.GroupId);

        var entry = RoundLinkCalls.AnswerAsync(world, stranger, code);
        await GroupLock.WaitUntilBlockedAsync(api.ConnectionString, holder.ProcessID);
        await MarkDeletedAsync(holder, world);
        await transaction.CommitAsync(TestContext.Current.CancellationToken);

        var (status, body) = await entry;
        Assert.Equal((HttpStatusCode.NotFound, NotFound), (status, RoundLinkCalls.Code(body)));
        Assert.Null(await RoundLinkCalls.MemberOfAsync(api.ConnectionString, world.GroupId, user));
        Assert.Empty(await RoundCalls.RowsAsync(api.ConnectionString, round));
    }

    /// <summary>The settings and the reports now take the live group's lock: one that waited for the deletion writes nothing.</summary>
    [Fact]
    public async Task SettingsAndReport_ThatWaitedForTheDeletion_WriteNothing()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        await using var holder = await MemberRows.OpenAsync(api.ConnectionString);
        await using var transaction = await holder.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await GroupLock.HoldAsync(holder, world.GroupId);

        var settings = world.SendAsync(A.Admin, HttpMethod.Patch, world.GroupPath + "/settings", """{"settings":{"schemaVersion":1,"scoring":{"bestOf":3}}}""");
        var report = ReportCalls.ReportAsync(world, A.Player, reported: null);
        await WaitUntilBlockedCountAsync(expected: 2);
        await MarkDeletedAsync(holder, world);
        await transaction.CommitAsync(TestContext.Current.CancellationToken);

        Assert.Equal((HttpStatusCode.NotFound, NotFound), await StatusAndCodeAsync(await settings));
        Assert.Equal((HttpStatusCode.NotFound, NotFound), await StatusAndCodeAsync(await report));
        Assert.Empty(await ReportCalls.RowsAsync(api.ConnectionString, world.GroupId));
        Assert.Equal(0L, await CountAsync("SELECT count(*) FROM groups.group_settings WHERE group_id = @id AND settings::text LIKE '%\"bestOf\": 3%'", world.GroupId));
    }

    /// <summary>Criterion 23: two unread of the deleted group and one of a live group give a list of one and one unread.</summary>
    [Fact]
    public async Task Notifications_OfADeletedGroup_AreNeitherListedNorCounted()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var liveMember = world.MemberIds[A.OutsiderMember];
        await world.InsertMemberAsync(A.OutsiderMember, "player", "active");
        var deletedRound = Guid.Parse((await RoundCalls.CreateAsync(world))["roundId"]!.GetValue<string>());
        var liveRound = await CreateRoundAsync(world, A.OutsiderMember, world.OtherGroupId);
        await N.RequestAsync(api, Request(world.GroupId, world.MemberIds[A.OutsiderMember], deletedRound));
        await N.RequestAsync(api, Request(world.GroupId, world.MemberIds[A.OutsiderMember], deletedRound));
        await N.RequestAsync(api, Request(world.OtherGroupId, liveMember, liveRound));
        Assert.Equal(3, (await N.ListAsync(world, world.Subjects[A.OutsiderMember]))["unreadCount"]!.GetValue<int>());

        await DeleteAsync(world);

        var list = await N.ListAsync(world, world.Subjects[A.OutsiderMember]);
        var item = Assert.Single(list["items"]!.AsArray())!;
        Assert.Equal(world.OtherGroupId, item["groupId"]!.GetValue<Guid>());
        Assert.Equal(1, list["unreadCount"]!.GetValue<int>());
    }

    /// <summary>Criterion 22: the push of a deleted group's round is not sent; the delivery fails as one whose person is gone.</summary>
    [Fact]
    public async Task Push_OfADeletedGroup_IsNotSent()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var round = Guid.Parse((await RoundCalls.CreateAsync(world))["roundId"]!.GetValue<string>());
        await N.RegisterAsync(world, world.Subjects[A.Player], Guid.NewGuid(), N.Token());
        await N.RequestAsync(api, Request(world.GroupId, world.MemberIds[A.Player], round));
        await DeleteAsync(world);

        await N.PumpAsync(api);

        Assert.Empty(gateway.Sent);
        Assert.Equal(
            1L,
            await N.CountAsync(
                api.ConnectionString,
                "SELECT count(*) FROM notifications.push_deliveries d JOIN notifications.notifications n ON n.id = d.notification_id WHERE n.member_id = @member AND d.state = 'failed' AND d.error_code = @code",
                ("member", world.MemberIds[A.Player]),
                ("code", PushMessages.RecipientGone)));
    }

    /// <summary>Criterion 24: with 100 active groups and one of them deleted, creating a group works again.</summary>
    [Fact]
    public async Task Ceiling_CountsOnlyLiveGroups()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var user = world.Users[A.Admin];
        for (var index = 0; index < MembershipCeiling - 2; index++)
        {
            await InsertGroupWithMemberAsync(user);
        }

        using (var hundredth = await world.SendAsync(A.Admin, HttpMethod.Post, GroupWorld.GroupsPath, """{"name":"Centésimo"}"""))
        {
            Assert.Equal(HttpStatusCode.Created, hundredth.StatusCode);
        }

        await DeleteAsync(world);

        using var created = await world.SendAsync(A.Admin, HttpMethod.Post, GroupWorld.GroupsPath, """{"name":"Mais um"}""");
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
    }

    /// <summary>Criterion 25: the sole admin of a deleted group with other members is not listed as a blocker.</summary>
    [Fact]
    public async Task Blockers_IgnoreADeletedGroup()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        Assert.NotEmpty(await BlockersAsync(world));

        await DeleteAsync(world);

        Assert.Empty(await BlockersAsync(world));
    }

    /// <summary>
    /// Criteria 26 and 27: the card counts the matches of the deleted group in a line without name nor modality, and its
    /// totals add the matches of a live group (3 + 2 = 5); the export keeps the membership (status as stored, no name),
    /// the attendance, the matches, the vote and the notification of the deleted group.
    /// </summary>
    [Fact]
    public async Task CardAndExport_KeepTheMembership_WithoutTheName()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var liveMember = world.MemberIds[A.OutsiderMember];
        await world.InsertMemberAsync(A.OutsiderMember, "player", "active");
        var person = world.MemberIds[A.OutsiderMember];
        await RoundCalls.ConfigureAttendanceAsync(world);
        var date = RoundCalls.FutureDate();
        var created = await RoundCalls.CreateAsync(world, RoundCalls.CreateBody(date, settings: VotingOn));
        var round = created["roundId"]!.GetValue<string>();
        var (answered, _, _) = await RoundCalls.RespondAsync(world, world.Subjects[A.OutsiderMember], round, going: true);
        Assert.Equal(HttpStatusCode.OK, answered);
        var phone = CourtPhone.New();
        for (var match = 0; match < DeletedGroupMatches; match++)
        {
            _ = await CourtCalls.AcceptedAsync(world, A.Scorekeeper, round, phone,
                [phone.MatchStarted(world.MemberIds[A.Admin], person), phone.Point("a"), phone.ManualEnd("a")]);
        }

        await PlayInTheLiveGroupAsync(world, liveMember, date);
        await N.RequestAsync(api, Request(world.GroupId, person, Guid.Parse(round)));
        api.Clock.SetNow(created["startsAt"]!.GetValue<DateTimeOffset>().AddHours(1));
        using (var closed = await world.SendAsync(A.Scorekeeper, HttpMethod.Post, RoundCalls.RoundPath(world, round) + "/close"))
        {
            Assert.Equal(HttpStatusCode.OK, closed.StatusCode);
        }

        using (var vote = await world.SendAsync(A.OutsiderMember, HttpMethod.Post, $"{RoundCalls.RoundPath(world, round)}/mvp-voting/vote",
            $$"""{"candidateMemberId":"{{world.MemberIds[A.Admin]}}"}"""))
        {
            Assert.Equal(HttpStatusCode.Created, vote.StatusCode);
        }

        await DeleteAsync(world);

        var season = await StatsCalls.MyStatsAsync(world, A.OutsiderMember, date[..4]);
        Assert.Equal(DeletedGroupMatches + LiveGroupMatches, season["total"]!["matchesPlayed"]!.GetValue<int>());
        var line = Assert.Single(season["groups"]!.AsArray(), item => item!["groupId"]!.GetValue<Guid>() == world.GroupId)!;
        Assert.Null(line["groupName"]);
        Assert.Null(line["modality"]);
        Assert.Equal(DeletedGroupMatches, line["matchesPlayed"]!.GetValue<int>());
        var live = Assert.Single(season["groups"]!.AsArray(), item => item!["groupId"]!.GetValue<Guid>() == world.OtherGroupId)!;
        Assert.Equal(LiveGroupMatches, live["matchesPlayed"]!.GetValue<int>());

        var export = await ExportAsync(world, A.OutsiderMember);
        var membership = Assert.Single(export["groups"]!.AsArray(), item => item!["groupId"]!.GetValue<Guid>() == world.GroupId)!;
        Assert.Null(membership["groupName"]);
        Assert.Equal("active", membership["status"]!.GetValue<string>());
        Assert.Equal(person, membership["memberId"]!.GetValue<Guid>());
        Assert.Contains(export["attendances"]!.AsArray(), item => item!["roundId"]!.GetValue<Guid>() == Guid.Parse(round));
        var played = Assert.Single(export["stats"]!.AsArray(), item => item!["groupId"]!.GetValue<Guid>() == world.GroupId)!;
        Assert.Equal(DeletedGroupMatches, played["matchesPlayed"]!.GetValue<int>());
        var cast = Assert.Single(export["mvpVotes"]!.AsArray())!;
        Assert.Equal((world.GroupId, world.MemberIds[A.Admin]), (cast["groupId"]!.GetValue<Guid>(), cast["candidateMemberId"]!.GetValue<Guid>()));
        var notification = Assert.Single(export["notifications"]!["notifications"]!.AsArray())!;
        Assert.Equal((world.GroupId, person), (notification["groupId"]!.GetValue<Guid>(), notification["memberId"]!.GetValue<Guid>()));
        Assert.DoesNotContain(GroupName, export.ToJsonString(), StringComparison.Ordinal);
    }

    /// <summary>The gap of part 1 closed by S2: the account's deletion erases the notifications and the phones of a deleted group's member.</summary>
    [Fact]
    public async Task AccountDeletion_ErasesTheNotificationsAndPhones_OfADeletedGroupsMember()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var member = world.MemberIds[A.Player];
        var token = N.Token();
        await N.RegisterAsync(world, world.Subjects[A.Player], Guid.NewGuid(), token);
        await N.RequestAsync(api, Request(world.GroupId, member, Guid.NewGuid()));
        Assert.Equal(1, await N.NotificationsOfMemberAsync(api.ConnectionString, member));
        Assert.Equal(1, await N.DeliveriesOfMemberAsync(api.ConnectionString, member));
        await DeleteAsync(world);

        using var deleted = await world.DeleteAccountAsync(A.Player);

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Equal(0, await N.NotificationsOfMemberAsync(api.ConnectionString, member));
        Assert.Equal(0, await N.DeliveriesOfMemberAsync(api.ConnectionString, member));
        Assert.Equal(0, await N.CountAsync(api.ConnectionString, "SELECT count(*) FROM notifications.push_devices WHERE expo_token = @token", ("token", token)));
    }

    /// <summary>Criterion 28: the operator's panel lists the live groups only.</summary>
    [Fact]
    public async Task OperatorPanel_DropsADeletedGroup()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        await DeleteAsync(world);

        var scope = api.Services.CreateAsyncScope();
        await using (scope.ConfigureAwait(false))
        {
            var groups = await scope.ServiceProvider.GetRequiredService<IGroupsMetrics>().ListAsync(TestContext.Current.CancellationToken);
            Assert.DoesNotContain(groups, group => group.GroupId == world.GroupId);
            Assert.Contains(groups, group => group.GroupId == world.OtherGroupId);
        }
    }

    private static async Task DeleteAsync(GroupWorld world)
    {
        using var response = await world.SendAsync(A.Admin, HttpMethod.Delete, world.GroupPath);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    private static NotificationRequest Request(Guid group, Guid member, Guid round) =>
        new($"test:{Guid.NewGuid():N}", NotificationRequestKind.WaitlistPromoted, member, group, round, DateTimeOffset.UtcNow.AddDays(2));

    private static async Task<Guid> CreateRoundAsync(GroupWorld world, A actor, Guid groupId)
    {
        using var response = await world.SendAsync(actor, HttpMethod.Post, $"{GroupWorld.GroupsPath}/{groupId}/rounds", RoundCalls.CreateBody());
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return Guid.Parse((await RoundCalls.JsonAsync(response))["roundId"]!.GetValue<string>());
    }

    /// <summary>Two matches of <paramref name="liveMember"/>, the live group's admin, against the co-admin, on <paramref name="date"/>.</summary>
    private async Task PlayInTheLiveGroupAsync(GroupWorld world, Guid liveMember, string date)
    {
        await world.InsertMemberAsync(A.CoAdmin, "player", "active", world.OtherGroupId);
        var rival = await MemberIdAsync(world.OtherGroupId, world.Users[A.CoAdmin]);
        var livePath = $"{GroupWorld.GroupsPath}/{world.OtherGroupId}/rounds";
        using var created = await world.SendAsync(A.OutsiderMember, HttpMethod.Post, livePath, RoundCalls.CreateBody(date));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var round = (await RoundCalls.JsonAsync(created))["roundId"]!.GetValue<string>();
        var phone = CourtPhone.New();
        for (var match = 0; match < LiveGroupMatches; match++)
        {
            using var response = await world.SendAsync(A.OutsiderMember, HttpMethod.Post, $"{livePath}/{round}/court-sessions/{phone.CourtSessionId}/events",
                CourtPhone.Body([phone.MatchStarted(liveMember, rival), phone.Point("a"), phone.ManualEnd("a")]));
            Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken));
        }
    }

    private async Task<Guid> MemberIdAsync(Guid groupId, Guid user)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var select = new NpgsqlCommand("SELECT id FROM groups.members WHERE group_id = @group AND user_id = @user", connection);
        select.Parameters.AddWithValue("group", groupId);
        select.Parameters.AddWithValue("user", user);
        return (Guid)(await select.ExecuteScalarAsync(TestContext.Current.CancellationToken))!;
    }

    private static async Task<JsonArray> BlockersAsync(GroupWorld world)
    {
        using var response = await world.SendAsync(A.Admin, HttpMethod.Get, "/v1/me/deletion-blockers");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await RoundCalls.JsonAsync(response))["blockers"]!.AsArray();
    }

    private static async Task<JsonObject> ExportAsync(GroupWorld world, A actor)
    {
        using var response = await world.SendAsync(actor, HttpMethod.Get, "/v1/me/export");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return JsonNode.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken))!.AsObject();
    }

    private static async Task<(HttpStatusCode Status, string? Code)> StatusAndCodeAsync(HttpResponseMessage response)
    {
        using (response)
        {
            var text = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
            return (response.StatusCode, JsonNode.Parse(text)?["code"]?.GetValue<string>());
        }
    }

    /// <summary>The deletion the API writes, by hand, inside the holder's transaction: it stands for a deletion that commits first.</summary>
    private static async Task MarkDeletedAsync(NpgsqlConnection holder, GroupWorld world)
    {
        await using var command = new NpgsqlCommand("UPDATE groups.groups SET deleted_at = now(), deleted_by_member_id = @by WHERE id = @id", holder);
        command.Parameters.AddWithValue("id", world.GroupId);
        command.Parameters.AddWithValue("by", world.MemberIds[A.Admin]);
        await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }

    private async Task InsertGroupWithMemberAsync(Guid user)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var insert = new NpgsqlCommand(
            """
            WITH g AS (INSERT INTO groups.groups (id, name, created_at) VALUES (gen_random_uuid(), 'Teto', now()) RETURNING id)
            INSERT INTO groups.members (id, group_id, user_id, role, member_type, status, joined_at)
            SELECT gen_random_uuid(), g.id, @user, 'player', 'drop_in', 'active', now() FROM g
            """,
            connection);
        insert.Parameters.AddWithValue("user", user);
        await insert.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }

    /// <summary>Until <paramref name="expected"/> sessions of the database wait on a lock (the second waits on the first).</summary>
    private async Task WaitUntilBlockedCountAsync(long expected)
    {
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var blocked = new NpgsqlCommand(
            "SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND cardinality(pg_blocking_pids(pid)) > 0", connection);
        while ((long)(await blocked.ExecuteScalarAsync(deadline.Token))! < expected)
        {
            await Task.Delay(TimeSpan.FromMilliseconds(20), deadline.Token);
        }
    }

    private async Task<long> CountAsync(string sql, Guid id)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var count = new NpgsqlCommand(sql, connection);
        count.Parameters.AddWithValue("id", id);
        return (long)(await count.ExecuteScalarAsync(TestContext.Current.CancellationToken))!;
    }
}
