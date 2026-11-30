using System.Net;
using System.Text.Json.Nodes;
using Npgsql;
using Sacou.Integration.Tests.Matches;
using Sacou.Integration.Tests.Sessions;
using Xunit;
using A = Sacou.Integration.Tests.Groups.GroupActor;

namespace Sacou.Integration.Tests.Groups;

/// <summary>
/// E6.10, S1 on the real API and a real Postgres: only the admin deletes; the group is marked, never erased; its invites
/// and guests do not come back; every read and write of the group then answers "not found"; the lock orders the deletion
/// with the other writes; and the account deletion still clears the person's member in a deleted group.
/// </summary>
public sealed class GroupDeletionTests(IntegrationDatabase database) : IAsyncLifetime
{
    private const string GroupName = "Racha de Terça";
    private const string NotFound = "groups.group-not-found";
    private const string Forbidden = "groups.forbidden";
    private const string InviteInvalid = "groups.invite-invalid";

    /// <summary>The deletion reads the API's clock a moment before the test does.</summary>
    private static readonly TimeSpan ClockTolerance = TimeSpan.FromSeconds(5);

    private readonly ApiWithDatabase api = new(database);

    public async ValueTask InitializeAsync() => await api.MigrateAsync();

    public async ValueTask DisposeAsync() => await api.DisposeAsync();

    /// <summary>Criterion 1: 204, the mark with the admin's member, and every member, level, settings and invite row still there.</summary>
    [Fact]
    public async Task Admin_DeletesTheGroup_AndOnlyTheMarkChanges()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        using (var level = await LevelCalls.SetAsync(world, A.Admin, world.MemberIds[A.Player], "4"))
        {
            Assert.Equal(HttpStatusCode.OK, level.StatusCode);
        }

        var membersBefore = await MemberSnapshotAsync(world.GroupId);
        var levelsBefore = await LevelSnapshotAsync(world.GroupId);

        using var response = await DeleteAsync(world, A.Admin);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var mark = await MarkAsync(world.GroupId);
        Assert.Equal(world.MemberIds[A.Admin], mark.DeletedBy);
        Assert.InRange(api.Clock.GetUtcNow() - mark.DeletedAt!.Value, TimeSpan.Zero, ClockTolerance);
        Assert.Equal(membersBefore, await MemberSnapshotAsync(world.GroupId));
        Assert.NotEmpty(levelsBefore);
        Assert.Equal(levelsBefore, await LevelSnapshotAsync(world.GroupId));
        Assert.Equal(1L, await CountAsync("SELECT count(*) FROM groups.group_settings WHERE group_id = @group", world.GroupId));
        Assert.Equal(1L, await CountAsync("SELECT count(*) FROM groups.invites WHERE group_id = @group", world.GroupId));
    }

    /// <summary>Door 1: the time and the admin of a deletion are written together, or neither.</summary>
    [Theory]
    [InlineData("deleted_at = now()")]
    [InlineData("deleted_by_member_id = gen_random_uuid()")]
    public async Task HalfAMark_IsRefusedByTheDatabase(string half)
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);

        var refused = await Assert.ThrowsAsync<PostgresException>(
            () => ExecuteAsync(connection, $"UPDATE groups.groups SET {half} WHERE id = @id", world.GroupId));

        Assert.Equal(("23514", "ck_groups_deleted"), (refused.SqlState, refused.ConstraintName));
    }

    /// <summary>Criterion 2: the other roles get 403 and the group keeps opening for everyone.</summary>
    [Theory]
    [InlineData(A.CoAdmin)]
    [InlineData(A.Scorekeeper)]
    [InlineData(A.Player)]
    public async Task OtherRoles_AreForbidden_AndTheGroupLives(A actor)
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);

        await AssertProblemAsync(await DeleteAsync(world, actor), HttpStatusCode.Forbidden, Forbidden);

        Assert.Null((await MarkAsync(world.GroupId)).DeletedAt);
        using var opened = await world.SendAsync(A.Player, HttpMethod.Get, world.GroupPath);
        Assert.Equal(HttpStatusCode.OK, opened.StatusCode);
    }

    /// <summary>Criterion 3: whoever is not an active member gets the not-found of a missing group; and so does a second deletion.</summary>
    [Theory]
    [InlineData(A.LeftMember)]
    [InlineData(A.RemovedMember)]
    [InlineData(A.OutsiderMember)]
    [InlineData(A.NonMember)]
    public async Task NonMembers_AreNotFound(A actor)
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);

        await AssertProblemAsync(await DeleteAsync(world, actor), HttpStatusCode.NotFound, NotFound);

        Assert.Null((await MarkAsync(world.GroupId)).DeletedAt);
    }

    [Fact]
    public async Task SecondDeletion_IsNotFound_AndAnotherGroupIdToo()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        using var first = await DeleteAsync(world, A.Admin);

        await AssertProblemAsync(await DeleteAsync(world, A.Admin), HttpStatusCode.NotFound, NotFound);
        using var missing = await world.SendAsync(A.Admin, HttpMethod.Delete, $"{GroupWorld.GroupsPath}/{Guid.NewGuid()}");
        Assert.Equal(HttpStatusCode.NotFound, missing.StatusCode);
    }

    /// <summary>Criterion 4: the admin made co-admin between the filter and the lock is judged as a co-admin, under the lock.</summary>
    [Fact]
    public async Task DemotionThatLandsBeforeTheLock_StopsTheDeletion()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        await using var holder = await MemberRows.OpenAsync(api.ConnectionString);
        await using var transaction = await holder.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await GroupLock.HoldAsync(holder, world.GroupId);

        var deletion = DeleteAsync(world, A.Admin);
        await GroupLock.WaitUntilBlockedAsync(api.ConnectionString, holder.ProcessID);
        await MemberRows.SetRoleAsync(api.ConnectionString, world.MemberIds[A.Admin], "co_admin");
        await transaction.CommitAsync(TestContext.Current.CancellationToken);

        await AssertProblemAsync(await deletion, HttpStatusCode.Forbidden, Forbidden);
        Assert.Null((await MarkAsync(world.GroupId)).DeletedAt);
    }

    /// <summary>Criterion 5: the valid invite is revoked at the deletion's instant, and its token is a dead link.</summary>
    [Fact]
    public async Task Deletion_RevokesTheInvites_AndTheTokenIsDead()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var (subject, _) = await world.RegisterPersonAsync();

        using var deleted = await DeleteAsync(world, A.Admin);

        var mark = await MarkAsync(world.GroupId);
        Assert.Equal(mark.DeletedAt, await RevokedAtAsync(world.Invite.Id));
        var body = GroupWorld.TokenBody(world.Invite.Token);
        await AssertProblemAsync(await world.SendAsAsync(subject, HttpMethod.Post, GroupWorld.PreviewPath, body), HttpStatusCode.NotFound, InviteInvalid);
        await AssertProblemAsync(await world.SendAsAsync(subject, HttpMethod.Post, GroupWorld.AcceptPath, body), HttpStatusCode.NotFound, InviteInvalid);
    }

    /// <summary>Criterion 6: the guests are removed and their names are gone; the members with an account stay active.</summary>
    [Fact]
    public async Task Deletion_RemovesTheGuests_AndErasesTheirNames()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        // A name no other test uses: the whole suite shares one database, and other groups keep their guests.
        var marker = "Canário " + Guid.NewGuid().ToString("N")[..10];
        Guid[] guests = [await GuestCalls.CreateAsync(world, marker), await GuestCalls.CreateAsync(world, "Bia"), await GuestCalls.CreateAsync(world, "Juca")];
        Assert.Equal(["guests.name"], await GuestCalls.FindTextAsync(api.ConnectionString, marker));

        using var deleted = await DeleteAsync(world, A.Admin);

        Assert.Equal(0L, await GuestCalls.CountAsync(api.ConnectionString, world.GroupId));
        Assert.Empty(await GuestCalls.FindTextAsync(api.ConnectionString, marker));
        foreach (var guest in guests)
        {
            var state = await MemberRows.ReadAsync(api.ConnectionString, guest);
            Assert.Equal(("removed", true), (state.Status, state.HasLeftAt));
        }

        Assert.Equal("active", (await MemberRows.ReadAsync(api.ConnectionString, world.MemberIds[A.Player])).Status);
        Assert.Equal("active", (await MemberRows.ReadAsync(api.ConnectionString, world.MemberIds[A.Admin])).Status);
    }

    /// <summary>Criteria 7 and 8: every route of the group is the not-found of a missing group, the admin's too, and the list drops it.</summary>
    [Fact]
    public async Task DeletedGroup_IsMissingForEveryone()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var round = await CourtCalls.RoundAsync(world);
        using var deleted = await DeleteAsync(world, A.Admin);

        foreach (var actor in new[] { A.Admin, A.Player })
        {
            await AssertProblemAsync(await world.SendAsync(actor, HttpMethod.Get, world.GroupPath), HttpStatusCode.NotFound, NotFound);
            await AssertProblemAsync(await world.SendAsync(actor, HttpMethod.Get, world.GroupPath + "/members"), HttpStatusCode.NotFound, NotFound);
            await AssertProblemAsync(await world.SendAsync(actor, HttpMethod.Get, world.GroupPath + "/rounds"), HttpStatusCode.NotFound, NotFound);
            await AssertProblemAsync(await world.SendAsync(actor, HttpMethod.Post, world.GroupPath + "/leave"), HttpStatusCode.NotFound, NotFound);
            await AssertProblemAsync(
                await world.SendAsync(actor, HttpMethod.Post, RoundCalls.RoundsPath(world), RoundCalls.CreateBody(RoundCalls.FutureDate())),
                HttpStatusCode.NotFound, NotFound);
            var phone = CourtPhone.New();
            await AssertProblemAsync(
                await CourtCalls.SendAsync(world, actor, round, phone, [phone.MatchStarted(world.MemberIds[A.Admin], world.MemberIds[A.Player])]),
                HttpStatusCode.NotFound, NotFound);
            Assert.DoesNotContain(world.GroupId, await MyGroupIdsAsync(world, actor));
        }

        Assert.Contains(world.OtherGroupId, await MyGroupIdsAsync(world, A.OutsiderMember));
    }

    /// <summary>Criterion 9, first order: a write holds the lock; the deletion waits for it, then runs.</summary>
    [Fact]
    public async Task DeletionWaitsForAWriteThatHoldsTheLock()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        await using var holder = await MemberRows.OpenAsync(api.ConnectionString);
        await using var transaction = await holder.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await GroupLock.HoldAsync(holder, world.GroupId);
        await ExecuteAsync(holder, "UPDATE groups.members SET role = 'scorekeeper' WHERE id = @id", world.MemberIds[A.Player]);

        var deletion = DeleteAsync(world, A.Admin);
        await GroupLock.WaitUntilBlockedAsync(api.ConnectionString, holder.ProcessID);
        Assert.False(deletion.IsCompleted);
        await transaction.CommitAsync(TestContext.Current.CancellationToken);

        using var response = await deletion;
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal("scorekeeper", (await MemberRows.ReadAsync(api.ConnectionString, world.MemberIds[A.Player])).Role);
    }

    /// <summary>
    /// Criterion 9, the other order: the deletion commits while a role change waits for the lock. Postgres checks the lock's
    /// <c>WHERE</c> again, finds a deleted group and the change writes nothing. The same for an invite acceptance.
    /// </summary>
    [Fact]
    public async Task WritesThatWaitedForTheDeletion_FindNoGroup()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        var (subject, user) = await world.RegisterPersonAsync();
        await using var holder = await MemberRows.OpenAsync(api.ConnectionString);
        await using var transaction = await holder.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await GroupLock.HoldAsync(holder, world.GroupId);

        var change = world.SendAsync(A.Admin, HttpMethod.Put, world.MemberPath(world.MemberIds[A.Player]) + "/role", """{"role":"scorekeeper"}""");
        var acceptance = world.SendAsAsync(subject, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(world.Invite.Token));
        await WaitUntilBlockedCountAsync(expected: 2);
        await MarkDeletedAsync(holder, world.GroupId, world.MemberIds[A.Admin]);
        await transaction.CommitAsync(TestContext.Current.CancellationToken);

        await AssertProblemAsync(await change, HttpStatusCode.NotFound, NotFound);
        await AssertProblemAsync(await acceptance, HttpStatusCode.NotFound, InviteInvalid);
        Assert.Equal("player", (await MemberRows.ReadAsync(api.ConnectionString, world.MemberIds[A.Player])).Role);
        Assert.Equal(0L, await CountAsync("SELECT count(*) FROM groups.members WHERE user_id = @group", user));
    }

    /// <summary>Criterion 10: a rename after the deletion is not found; one that passed the filter and waited changes nothing.</summary>
    [Fact]
    public async Task Rename_NeverChangesADeletedGroup()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        await using var holder = await MemberRows.OpenAsync(api.ConnectionString);
        await using var transaction = await holder.BeginTransactionAsync(TestContext.Current.CancellationToken);
        await GroupLock.HoldAsync(holder, world.GroupId);

        var racing = world.SendAsync(A.CoAdmin, HttpMethod.Patch, world.GroupPath, """{"name":"Outro nome"}""");
        await GroupLock.WaitUntilBlockedAsync(api.ConnectionString, holder.ProcessID);
        await MarkDeletedAsync(holder, world.GroupId, world.MemberIds[A.Admin]);
        await transaction.CommitAsync(TestContext.Current.CancellationToken);

        await AssertProblemAsync(await racing, HttpStatusCode.Forbidden, Forbidden);
        await AssertProblemAsync(
            await world.SendAsync(A.CoAdmin, HttpMethod.Patch, world.GroupPath, """{"name":"Outro nome"}"""), HttpStatusCode.NotFound, NotFound);
        Assert.Equal(GroupName, await NameAsync(world.GroupId));
    }

    /// <summary>Criterion 11: the account deletion locks the deleted group too and clears the person's user id in both groups.</summary>
    [Fact]
    public async Task AccountDeletion_ClearsTheMemberInADeletedGroupToo()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        await world.InsertMemberAsync(A.Player, "player", "active", world.OtherGroupId);
        using var deleted = await DeleteAsync(world, A.Admin);

        using var erased = await world.DeleteAccountAsync(A.Player);

        Assert.Equal(HttpStatusCode.NoContent, erased.StatusCode);
        Assert.Equal(0L, await CountAsync("SELECT count(*) FROM groups.members WHERE user_id = @group", world.Users[A.Player]));
    }

    /// <summary>The sole admin of a deleted group with other members is no longer held back by it (DeletionRules).</summary>
    [Fact]
    public async Task AccountDeletion_OfTheAdminWhoDeletedTheGroup_IsNotBlocked()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        using var deleted = await DeleteAsync(world, A.Admin);

        using var erased = await world.DeleteAccountAsync(A.Admin);

        Assert.Equal(HttpStatusCode.NoContent, erased.StatusCode);
        Assert.Equal(0L, await CountAsync("SELECT count(*) FROM groups.members WHERE user_id = @group", world.Users[A.Admin]));
    }

    /// <summary>L1: one line says a group was deleted; no line has its id, a member id, a user id or a name.</summary>
    [Fact]
    public async Task Logs_SayOnlyThatAGroupWasDeleted()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, GroupName);
        await GuestCalls.CreateAsync(world, "Canário");
        var start = api.Logs.Count;

        using var deleted = await DeleteAsync(world, A.Admin);

        var lines = api.Logs.EntriesSince(start);
        Assert.Contains(lines, line => line.Contains("Group deleted.", StringComparison.Ordinal));
        string[] names = [GroupName, "Canário", "Canario", world.Subjects[A.Admin]];
        Assert.DoesNotContain(lines, line => names.Any(name => line.Contains(name, StringComparison.OrdinalIgnoreCase)));
        // The host logs the request path, with the route's group id, for every group route; the Sacou's own lines never do.
        string[] ids = [world.GroupId.ToString(), world.GroupId.ToString("N"), world.MemberIds[A.Admin].ToString(), world.Users[A.Admin].ToString()];
        var own = lines.Where(line => line.StartsWith("Sacou.", StringComparison.Ordinal) && !line.Contains(" scope: ", StringComparison.Ordinal));
        Assert.DoesNotContain(own, line => ids.Any(id => line.Contains(id, StringComparison.OrdinalIgnoreCase)));
    }

    private static Task<HttpResponseMessage> DeleteAsync(GroupWorld world, A actor) => world.SendAsync(actor, HttpMethod.Delete, world.GroupPath);

    private static async Task AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        using (response)
        {
            Assert.Equal(status, response.StatusCode);
            var text = await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken);
            Assert.Equal(code, JsonNode.Parse(text)!["code"]!.GetValue<string>());
        }
    }

    private static async Task<List<Guid>> MyGroupIdsAsync(GroupWorld world, A actor)
    {
        using var response = await world.SendAsync(actor, HttpMethod.Get, GroupWorld.GroupsPath);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = JsonNode.Parse(await response.Content.ReadAsStringAsync(TestContext.Current.CancellationToken))!.AsArray();
        return [.. body.Select(group => group!["groupId"]!.GetValue<Guid>())];
    }

    /// <summary>The deletion the API writes, by hand, inside the holder's transaction: it stands for a deletion that commits first.</summary>
    private static Task MarkDeletedAsync(NpgsqlConnection holder, Guid groupId, Guid adminMemberId) =>
        ExecuteAsync(holder, "UPDATE groups.groups SET deleted_at = now(), deleted_by_member_id = @by WHERE id = @id", groupId, adminMemberId);

    private static async Task ExecuteAsync(NpgsqlConnection connection, string sql, Guid id, Guid? by = null)
    {
        await using var command = new NpgsqlCommand(sql, connection);
        command.Parameters.AddWithValue("id", id);
        if (by is { } member)
        {
            command.Parameters.AddWithValue("by", member);
        }

        await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }

    /// <summary>
    /// Until <paramref name="expected"/> sessions wait on a lock. The second one in a row lock's queue waits on the first
    /// waiter, not on the holder, so the count is of every blocked session of the database.
    /// </summary>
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

    private async Task<(DateTimeOffset? DeletedAt, Guid? DeletedBy)> MarkAsync(Guid groupId)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var select = new NpgsqlCommand("SELECT deleted_at, deleted_by_member_id FROM groups.groups WHERE id = @id", connection);
        select.Parameters.AddWithValue("id", groupId);
        await using var reader = await select.ExecuteReaderAsync(TestContext.Current.CancellationToken);
        Assert.True(await reader.ReadAsync(TestContext.Current.CancellationToken));
        return (reader.IsDBNull(0) ? null : reader.GetFieldValue<DateTimeOffset>(0), reader.IsDBNull(1) ? null : reader.GetGuid(1));
    }

    private async Task<DateTimeOffset?> RevokedAtAsync(Guid inviteId)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var select = new NpgsqlCommand("SELECT revoked_at FROM groups.invites WHERE id = @id", connection);
        select.Parameters.AddWithValue("id", inviteId);
        var value = await select.ExecuteScalarAsync(TestContext.Current.CancellationToken);
        return value is DateTime at ? new DateTimeOffset(at, TimeSpan.Zero) : (DateTimeOffset?)value;
    }

    private async Task<string> NameAsync(Guid groupId)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var select = new NpgsqlCommand("SELECT name FROM groups.groups WHERE id = @id", connection);
        select.Parameters.AddWithValue("id", groupId);
        return (string)(await select.ExecuteScalarAsync(TestContext.Current.CancellationToken))!;
    }

    /// <summary>Every member row of the group, whole and in a stable order, to prove the deletion changed none of them.</summary>
    private async Task<List<string>> MemberSnapshotAsync(Guid groupId)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var select = new NpgsqlCommand(
            "SELECT concat_ws('|', id, user_id, role, member_type, status, joined_at, left_at) FROM groups.members WHERE group_id = @id ORDER BY id",
            connection);
        select.Parameters.AddWithValue("id", groupId);
        await using var reader = await select.ExecuteReaderAsync(TestContext.Current.CancellationToken);
        var rows = new List<string>();
        while (await reader.ReadAsync(TestContext.Current.CancellationToken))
        {
            rows.Add(reader.GetString(0));
        }

        return rows;
    }

    /// <summary>Every level row of the group, whole and in a stable order: the admin's notes stay until the purge (E6.11).</summary>
    private async Task<List<string>> LevelSnapshotAsync(Guid groupId)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var select = new NpgsqlCommand(
            "SELECT concat_ws('|', member_id, level_tenths, set_by_member_id, set_at) FROM groups.member_levels WHERE group_id = @id ORDER BY member_id",
            connection);
        select.Parameters.AddWithValue("id", groupId);
        await using var reader = await select.ExecuteReaderAsync(TestContext.Current.CancellationToken);
        var rows = new List<string>();
        while (await reader.ReadAsync(TestContext.Current.CancellationToken))
        {
            rows.Add(reader.GetString(0));
        }

        return rows;
    }

    /// <summary>A count with one id parameter, named <c>@group</c> whatever the id is.</summary>
    private async Task<long> CountAsync(string sql, Guid id)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var count = new NpgsqlCommand(sql, connection);
        count.Parameters.AddWithValue("group", id);
        return (long)(await count.ExecuteScalarAsync(TestContext.Current.CancellationToken))!;
    }
}
