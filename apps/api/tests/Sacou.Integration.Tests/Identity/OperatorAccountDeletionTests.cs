using System.Diagnostics;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Sacou.Api.Operations;
using Sacou.Integration.Tests.Groups;
using Sacou.Integration.Tests.Notifications;
using Sacou.Modules.Identity.Contracts;
using Sacou.Tests.TestSupport;
using Xunit;
using A = Sacou.Integration.Tests.Groups.GroupActor;

namespace Sacou.Integration.Tests.Identity;

/// <summary>
/// S1 of E6.9: the operator deletes an account asked for by e-mail, by its Firebase UID, with <c>delete-account</c> on a
/// real Postgres. The same steps as <c>DELETE /v1/me</c>, and the group the person ran alone gets its oldest member with
/// an account as Admin (question 231). The database is shared: every row read here belongs to this test's world.
/// </summary>
public sealed class OperatorAccountDeletionTests(IntegrationDatabase database) : IAsyncLifetime
{
    private const string MePath = "/v1/me";
    private const string Nickname = "Pedido-por-email";
    private const int Succeeded = 0;
    private const int NoAccount = 3;
    private const int Failed = 5;
    private const string ApiAssembly = "Sacou.Api.dll";

    private static readonly TimeSpan ExitTimeout = TimeSpan.FromSeconds(60);
    private static readonly TimeSpan ClockTolerance = TimeSpan.FromMinutes(1);

    private readonly ApiWithDatabase api = new(database);
    /// <summary>What the command wrote and logged, each run: the logs of the arrangement (HTTP calls) are not the command's.</summary>
    private readonly List<string> outputs = [];

    public async ValueTask InitializeAsync() => await api.MigrateAsync();

    public async ValueTask DisposeAsync() => await api.DisposeAsync();

    /// <summary>Criteria 1, 3, 4 and 8: everything of the person goes, the heir runs the group, and the rest is untouched.</summary>
    [Fact]
    public async Task OperatorDeletion_ErasesThePerson_PromotesTheOldest_AndOnlyOnce()
    {
        using var client = api.CreateClient();
        var groupName = "Racha do pedido " + Guid.NewGuid().ToString("N")[..8];
        var soloName = "Racha solitário " + Guid.NewGuid().ToString("N")[..8];
        var guestName = "Convidado-" + Guid.NewGuid().ToString("N")[..8];
        var world = await GroupWorld.CreateAsync(api, client, groupName);
        var person = world.MemberIds[A.Admin];
        var uid = world.Subjects[A.Admin];
        // Co-admin, scorekeeper and player joined at the same instant: the lowest member id inherits.
        await SameJoinedAtAsync(world.GroupId, world.MemberIds[A.CoAdmin], world.MemberIds[A.Scorekeeper], world.MemberIds[A.Player]);
        var heir = await OldestOtherActiveMemberAsync(world.GroupId, person);
        var soloGroup = await world.CreateGroupAsync(A.Admin, soloName);
        using (var guest = await world.SendAsync(A.Admin, HttpMethod.Post, $"{GroupWorld.GroupsPath}/{soloGroup}/guests", GuestCalls.AddBody(Guid.NewGuid(), guestName)))
        {
            Assert.Equal(HttpStatusCode.Created, guest.StatusCode);
        }

        await PutProfileAsync(world, A.Admin, Nickname);
        await PutProfileAsync(world, A.OutsiderMember, "Sem-relacao");
        using (var level = await LevelCalls.SetAsync(world, A.CoAdmin, person, "4"))
        {
            Assert.Equal(HttpStatusCode.OK, level.StatusCode);
        }

        await NotificationCalls.RegisterAsync(world, uid, Guid.NewGuid(), NotificationCalls.Token());
        await NotificationCalls.RegisterAsync(world, world.Subjects[A.OutsiderMember], Guid.NewGuid(), NotificationCalls.Token());
        var outsiderBefore = await PersonRowsAsync(world.Users[A.OutsiderMember]);

        var (code, output) = await RunAsync(uid);

        Assert.Equal(Succeeded, code);
        Assert.Matches(@"^delete-account: ok, account erased, 1 groups with a new admin, 1 groups left without admin, \d+\.\d s$", output.TrimEnd());
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM identity.users WHERE id = @id", world.Users[A.Admin]));
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM identity.player_profiles WHERE user_id = @id", world.Users[A.Admin]));
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM groups.members WHERE user_id = @id", world.Users[A.Admin]));
        Assert.Equal(new MemberState("admin", "drop_in", "left", HasLeftAt: true), await MemberRows.ReadAsync(api.ConnectionString, person));
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM groups.member_levels WHERE member_id = @id", person));
        Assert.Equal(1, await CountAsync("SELECT count(*) FROM groups.invites WHERE id = @id AND revoked_at IS NOT NULL", world.Invite.Id));
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM notifications.push_devices WHERE user_id = @id", world.Users[A.Admin]));
        var deletedAt = await ScalarAsync<DateTime>("SELECT deleted_at FROM identity.deleted_accounts WHERE subject_hash = @id", ("id", Hash(uid)));
        Assert.InRange(new DateTimeOffset(deletedAt, TimeSpan.Zero), api.Clock.GetUtcNow() - ClockTolerance, api.Clock.GetUtcNow() + ClockTolerance);
        Assert.Equal(1, await MemberRows.CountActiveAdminsAsync(api.ConnectionString, world.GroupId));
        Assert.Equal("admin", (await MemberRows.ReadAsync(api.ConnectionString, heir)).Role);
        Assert.Equal(0, await MemberRows.CountActiveAdminsAsync(api.ConnectionString, soloGroup));
        Assert.Empty(await GuestCalls.FindTextAsync(api.ConnectionString, guestName));
        Assert.Equal(outsiderBefore, await PersonRowsAsync(world.Users[A.OutsiderMember]));

        await AssertTheApiRefusesThePersonAsync(uid);

        var before = await WorldRowsAsync(world, soloGroup, uid);
        var (again, secondOutput) = await RunAsync(uid);

        Assert.Equal(Succeeded, again);
        Assert.Equal("delete-account: ok, already erased; nothing to do", secondOutput.TrimEnd());
        Assert.Equal(before, await WorldRowsAsync(world, soloGroup, uid));

        AssertNothingPersonal(uid, Nickname, groupName, soloName, guestName, world.Users[A.Admin], person, heir, world.GroupId);
    }

    /// <summary>Criterion 2: another active admin runs the group, so nobody is promoted and no group is counted.</summary>
    [Fact]
    public async Task AnotherActiveAdmin_PromotesNobody_AndCountsNothing()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        await MemberRows.SetRoleAsync(api.ConnectionString, world.MemberIds[A.CoAdmin], "admin");

        var (code, output) = await RunAsync(world.Subjects[A.Admin]);

        Assert.Equal(Succeeded, code);
        Assert.StartsWith("delete-account: ok, account erased, 0 groups with a new admin, 0 groups left without admin, ", output, StringComparison.Ordinal);
        Assert.Equal(1, await MemberRows.CountActiveAdminsAsync(api.ConnectionString, world.GroupId));
        Assert.Equal("player", (await MemberRows.ReadAsync(api.ConnectionString, world.MemberIds[A.Player])).Role);
    }

    /// <summary>Criterion 5: a UID with no account and no mark writes no mark (through the API's services).</summary>
    [Fact]
    public async Task UnknownUid_IsNoAccount_AndWritesNoMark()
    {
        using var client = api.CreateClient();
        var uid = "uid-" + Guid.NewGuid().ToString("N");
        var marks = await CountAsync("SELECT count(*) FROM identity.deleted_accounts");

        var (code, output) = await RunAsync(uid);

        Assert.Equal(NoAccount, code);
        Assert.Equal("delete-account: no account with this uid; nothing written", output.TrimEnd());
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM identity.deleted_accounts WHERE subject_hash = @id", Hash(uid)));
        Assert.True(await CountAsync("SELECT count(*) FROM identity.deleted_accounts") >= marks);
        AssertNothingPersonal(uid);
    }

    /// <summary>Criteria 5, 8 and 10 in a real process on the real database: exit 3, one line, no port, no UID.</summary>
    [Fact]
    public async Task UnknownUid_InARealProcess_ExitsWith3_AndNeverListens()
    {
        var uid = "uid-" + Guid.NewGuid().ToString("N");

        var (code, stdout, stderr) = await RunProcessAsync(uid);

        Assert.True(code == NoAccount, $"exit {code}: {stderr}");
        // The console logs share stdout with the command (Cloud Logging reads it); the command's own line is the last one.
        var lines = stdout.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        Assert.Equal("delete-account: no account with this uid; nothing written", lines[^1]);
        Assert.Single(lines, line => line.StartsWith("delete-account:", StringComparison.Ordinal));
        Assert.DoesNotContain("listening", stdout + stderr, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(uid, stdout + stderr, StringComparison.Ordinal);
        Assert.DoesNotContain(new NpgsqlConnectionStringBuilder(api.ConnectionString).Password!, stdout + stderr, StringComparison.Ordinal);
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM identity.deleted_accounts WHERE subject_hash = @id", Hash(uid)));
    }

    /// <summary>
    /// Criterion 11: the dry run, in either order, tells what the deletion would do and writes nothing; with no account it
    /// is the same 3, and after the deletion the same "already erased".
    /// </summary>
    [Fact]
    public async Task DryRun_Previews_AndWritesNothing()
    {
        using var client = api.CreateClient();
        var groupName = "Racha da prévia " + Guid.NewGuid().ToString("N")[..8];
        var world = await GroupWorld.CreateAsync(api, client, groupName);
        var uid = world.Subjects[A.Admin];
        var soloGroup = await world.CreateGroupAsync(A.Admin, "Racha solitário da prévia");
        using (var guest = await world.SendAsync(A.Admin, HttpMethod.Post, $"{GroupWorld.GroupsPath}/{soloGroup}/guests", GuestCalls.AddBody(Guid.NewGuid(), "Convidado-previa")))
        {
            Assert.Equal(HttpStatusCode.Created, guest.StatusCode);
        }

        await PutProfileAsync(world, A.Admin, Nickname);
        var before = await WorldRowsAsync(world, soloGroup, uid);
        const string Expected = "delete-account: dry run, account found, 1 groups would get a new admin; nothing written";

        var (code, output) = await RunAsync(["--dry-run", "--uid", uid]);
        var (otherOrder, otherOutput) = await RunAsync(["--uid", uid, "--dry-run"]);

        Assert.Equal((Succeeded, Expected), (code, output.TrimEnd()));
        Assert.Equal((Succeeded, Expected), (otherOrder, otherOutput.TrimEnd()));
        Assert.Equal(before, await WorldRowsAsync(world, soloGroup, uid));
        Assert.Equal(1, await CountAsync("SELECT count(*) FROM identity.users WHERE id = @id", world.Users[A.Admin]));

        var unknown = "uid-" + Guid.NewGuid().ToString("N");
        var (noAccount, noAccountOutput) = await RunAsync(["--dry-run", "--uid", unknown]);
        Assert.Equal((NoAccount, "delete-account: no account with this uid; nothing written"), (noAccount, noAccountOutput.TrimEnd()));

        Assert.Equal(Succeeded, (await RunAsync(uid)).Code);
        var (gone, goneOutput) = await RunAsync(["--dry-run", "--uid", uid]);
        Assert.Equal((Succeeded, "delete-account: ok, already erased; nothing to do"), (gone, goneOutput.TrimEnd()));

        AssertNothingPersonal(uid, Nickname, groupName, unknown, world.Users[A.Admin], world.MemberIds[A.Admin], world.GroupId);
    }

    /// <summary>
    /// Criterion 14: a database failure in the first pass exits 5 with the account still there, logging only the
    /// exception's type; the next run, without the failure, erases it.
    /// </summary>
    [Fact]
    public async Task FailureInTheFirstPass_ExitsFive_AndTheNextRunErases()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var uid = world.Subjects[A.Admin];

        var (code, output) = await RunAsync(["--uid", uid], new FailingErasure(failOnCall: 0));

        Assert.Equal((Failed, "delete-account: failed (identity.operator-deletion-interrupted); run again"), (code, output.TrimEnd()));
        Assert.Equal(1, await CountAsync("SELECT count(*) FROM identity.users WHERE id = @id", world.Users[A.Admin]));
        Assert.Contains(outputs, line => line.Contains(nameof(NpgsqlException), StringComparison.Ordinal));
        Assert.DoesNotContain(outputs, line => line.Contains(FailingErasure.Message, StringComparison.Ordinal));

        var (again, secondOutput) = await RunAsync(uid);

        Assert.Equal(Succeeded, again);
        Assert.StartsWith("delete-account: ok, account erased, ", secondOutput, StringComparison.Ordinal);
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM identity.users WHERE id = @id", world.Users[A.Admin]));
        AssertNothingPersonal(uid, world.Users[A.Admin], world.MemberIds[A.Admin], world.GroupId);
    }

    /// <summary>
    /// Criterion 14: a failure in the sweep, after the mark, exits 5; the next run finds the mark and stops at "already
    /// erased" (the accepted risk of ADR 0056, D7: the sweep is not repeated).
    /// </summary>
    [Fact]
    public async Task FailureInTheSweep_ExitsFive_AndTheNextRunIsAlreadyErased()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var uid = world.Subjects[A.Admin];

        var (code, _) = await RunAsync(["--uid", uid], new FailingErasure(failOnCall: 1));

        Assert.Equal(Failed, code);
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM identity.users WHERE id = @id", world.Users[A.Admin]));
        Assert.Equal(1, await CountAsync("SELECT count(*) FROM identity.deleted_accounts WHERE subject_hash = @id", Hash(uid)));

        var (again, secondOutput) = await RunAsync(uid);

        Assert.Equal((Succeeded, "delete-account: ok, already erased; nothing to do"), (again, secondOutput.TrimEnd()));
        AssertNothingPersonal(uid, world.Users[A.Admin], world.MemberIds[A.Admin], world.GroupId);
    }

    /// <summary>
    /// Criterion 15 (D7a with the operator as the caller, the arrangement of C4): an acceptance resolved the person, and
    /// the whole command runs before its transaction. The acceptance is refused, and no active member of the person is left.
    /// </summary>
    [Fact]
    public async Task AcceptanceResolvedBeforeTheCommand_LeavesNoActiveMember()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var uid = world.Subjects[A.NonMember];
        var command = -1;
        api.AfterCurrentUserResolved = async () => command = (await RunAsync(uid)).Code;

        using var accepted = await world.SendAsync(A.NonMember, HttpMethod.Post, GroupWorld.AcceptPath, GroupWorld.TokenBody(world.Invite.Token));

        Assert.Equal(Succeeded, command);
        Assert.Equal(HttpStatusCode.Forbidden, accepted.StatusCode);
        Assert.Equal("identity.user-not-registered", await CodeAsync(accepted));
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM groups.members WHERE user_id = @id AND status = 'active'", world.Users[A.NonMember]));
        AssertNothingPersonal(uid, world.Users[A.NonMember], world.GroupId);
    }

    /// <summary>
    /// Criterion 16, the behaviour of today's <c>AfterRestore</c> confirmed (ADR 0091): in a deleted group (ADR 0089)
    /// where the person is the only admin, the link goes as in <c>DELETE /v1/me</c> and the oldest active member with an
    /// account becomes Admin, as in a live group. The preview reads only live groups, so neither number counts it.
    /// </summary>
    [Fact]
    public async Task DeletedGroup_LinkGoes_AndTheOldestIsPromoted_WithoutBeingCounted()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);
        var person = world.MemberIds[A.Admin];
        var heir = await OldestOtherActiveMemberAsync(world.GroupId, person);
        await DeleteGroupAsync(world.GroupId, person);

        var (preview, previewOutput) = await RunAsync(["--dry-run", "--uid", world.Subjects[A.Admin]]);
        var (code, output) = await RunAsync(world.Subjects[A.Admin]);

        Assert.Equal((Succeeded, "delete-account: dry run, account found, 0 groups would get a new admin; nothing written"), (preview, previewOutput.TrimEnd()));
        Assert.Equal(Succeeded, code);
        Assert.StartsWith("delete-account: ok, account erased, 0 groups with a new admin, 0 groups left without admin, ", output, StringComparison.Ordinal);
        Assert.Equal(new MemberState("admin", "drop_in", "left", HasLeftAt: true), await MemberRows.ReadAsync(api.ConnectionString, person));
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM groups.members WHERE user_id = @id", world.Users[A.Admin]));
        Assert.Equal("admin", (await MemberRows.ReadAsync(api.ConnectionString, heir)).Role);
        Assert.Equal(1, await CountAsync("SELECT count(*) FROM groups.groups WHERE id = @id AND deleted_at IS NOT NULL", world.GroupId));
        AssertNothingPersonal(world.Subjects[A.Admin], world.Users[A.Admin], person, heir, world.GroupId);
    }

    /// <summary>Criterion 8: the outputs and the logs of this API hold no login, hash, id, name nor the database password.</summary>
    private void AssertNothingPersonal(string uid, params object[] more)
    {
        var forbidden = more.Select(value => Convert.ToString(value, CultureInfo.InvariantCulture)!)
            .Append(uid)
            .Append(Convert.ToHexString(Hash(uid)))
            .Append(new NpgsqlConnectionStringBuilder(api.ConnectionString).Password!);
        var everything = string.Join('\n', outputs);
        Assert.All(forbidden, text => Assert.DoesNotContain(text, everything, StringComparison.OrdinalIgnoreCase));
    }

    private Task<(int Code, string Output)> RunAsync(string uid) => RunAsync(["--uid", uid]);

    /// <summary>The command through the API's services; with <paramref name="erasure"/>, one more module erasure after the API's own.</summary>
    private async Task<(int Code, string Output)> RunAsync(string[] arguments, IAccountErasure? erasure = null)
    {
        var command = OperationCommands.TryMatch([DeleteAccountCommand.Name, .. arguments]);
        await using var output = new StringWriter(CultureInfo.InvariantCulture);
        var logged = api.Logs.Count;
        int code;
        if (erasure is null)
        {
            code = await command!.RunAsync(api.Services, output, TestContext.Current.CancellationToken);
        }
        else
        {
            await using var failing = api.WithWebHostBuilder(builder => builder.ConfigureTestServices(services => services.AddSingleton(erasure)));
            code = await command!.RunAsync(failing.Services, output, TestContext.Current.CancellationToken);
        }

        outputs.Add(output.ToString());
        outputs.AddRange(api.Logs.EntriesSince(logged));
        return (code, output.ToString());
    }

    /// <summary>The group deleted by its admin (ADR 0089), as the delete route leaves it.</summary>
    private async Task DeleteGroupAsync(Guid group, Guid byMember)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var update = new NpgsqlCommand(
            "UPDATE groups.groups SET deleted_at = now(), deleted_by_member_id = @member WHERE id = @group", connection);
        update.Parameters.AddWithValue("member", byMember);
        update.Parameters.AddWithValue("group", group);
        Assert.Equal(1, await update.ExecuteNonQueryAsync(TestContext.Current.CancellationToken));
    }

    /// <summary>An erasure that fails as a lost connection would, on its <c>failOnCall</c>-th call (0-based), after the API's own.</summary>
    private sealed class FailingErasure(int failOnCall) : IAccountErasure
    {
        public const string Message = "connection lost at 10.0.0.9";

        private int calls;

        public Task<IReadOnlyList<Guid>> EraseAsync(Guid userId, ErasureMode mode, CancellationToken cancellationToken) =>
            Interlocked.Increment(ref calls) - 1 == failOnCall
                ? throw new NpgsqlException(Message)
                : Task.FromResult<IReadOnlyList<Guid>>([]);
    }

    /// <summary>The API's binary, as the operator runs it, with the database as <c>SACOU_DATABASE_URL</c>.</summary>
    private async Task<(int Code, string Stdout, string Stderr)> RunProcessAsync(string uid)
    {
        var server = new NpgsqlConnectionStringBuilder(api.ConnectionString);
        var start = new ProcessStartInfo(DotnetHost())
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            WorkingDirectory = AppContext.BaseDirectory,
        };
        foreach (var argument in new[] { Path.Combine(AppContext.BaseDirectory, ApiAssembly), DeleteAccountCommand.Name, "--uid", uid })
        {
            start.ArgumentList.Add(argument);
        }

        foreach (var key in start.Environment.Keys.Where(key => key.StartsWith("SACOU_", StringComparison.OrdinalIgnoreCase)).ToList())
        {
            start.Environment.Remove(key);
        }

        // An insecure sslmode is accepted only in Development (ADR 0068, D5); the test database has no TLS.
        start.Environment["ASPNETCORE_ENVIRONMENT"] = "Development";
        start.Environment["ASPNETCORE_URLS"] = "http://127.0.0.1:1";
        start.Environment["SACOU_DATABASE_URL"] =
            $"postgresql://{Uri.EscapeDataString(server.Username!)}:{Uri.EscapeDataString(server.Password!)}@{server.Host}:{server.Port}/{server.Database}?sslmode=disable";

        using var process = Process.Start(start) ?? throw new InvalidOperationException("dotnet did not start.");
        var stdout = process.StandardOutput.ReadToEndAsync(TestContext.Current.CancellationToken);
        var stderr = process.StandardError.ReadToEndAsync(TestContext.Current.CancellationToken);
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(TestContext.Current.CancellationToken);
        timeout.CancelAfter(ExitTimeout);
        try
        {
            await process.WaitForExitAsync(timeout.Token);
        }
        catch (OperationCanceledException)
        {
            process.Kill(entireProcessTree: true);
            throw new TimeoutException("The command did not exit on its own: the server started.");
        }

        return (process.ExitCode, await stdout, await stderr);
    }

    private static string DotnetHost()
    {
        var root = Path.GetFullPath(Path.Combine(RuntimeEnvironment.GetRuntimeDirectory(), "..", "..", ".."));
        return Path.Combine(root, OperatingSystem.IsWindows() ? "dotnet.exe" : "dotnet");
    }

    /// <summary>Criterion 3: the deleted login gets 410 on the sign-in and 403 elsewhere, and no row is created.</summary>
    private async Task AssertTheApiRefusesThePersonAsync(string subject)
    {
        using var client = api.CreateClient();
        var token = TestIdToken.Valid(api.Key, DateTimeOffset.FromUnixTimeSeconds(api.Clock.GetUtcNow().ToUnixTimeSeconds()))
            .With("sub", subject).With("user_id", subject).Sign();
        using var signIn = new HttpRequestMessage(HttpMethod.Post, MePath);
        signIn.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var gone = await client.SendAsync(signIn, TestContext.Current.CancellationToken);
        using var profile = new HttpRequestMessage(HttpMethod.Get, ProfileRows.ProfilePath);
        profile.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        using var unregistered = await client.SendAsync(profile, TestContext.Current.CancellationToken);

        Assert.Equal(HttpStatusCode.Gone, gone.StatusCode);
        Assert.Equal("identity.account-deleted", await CodeAsync(gone));
        Assert.Equal(HttpStatusCode.Forbidden, unregistered.StatusCode);
        Assert.Equal("identity.user-not-registered", await CodeAsync(unregistered));
        Assert.Equal(0, await CountAsync("SELECT count(*) FROM identity.users WHERE firebase_uid = @id", subject));
    }

    private static async Task<string?> CodeAsync(HttpResponseMessage response) =>
        (await response.Content.ReadFromJsonAsync<JsonObject>(TestContext.Current.CancellationToken))?["code"]?.GetValue<string>();

    private static async Task PutProfileAsync(GroupWorld world, A actor, string nickname)
    {
        using var response = await world.SendAsync(actor, HttpMethod.Put, ProfileRows.ProfilePath, ProfileRows.Body(nickname: nickname));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private static byte[] Hash(string uid) => SHA256.HashData(Encoding.UTF8.GetBytes(uid));

    private async Task SameJoinedAtAsync(Guid group, Guid first, params Guid[] others)
    {
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var update = new NpgsqlCommand(
            "UPDATE groups.members SET joined_at = (SELECT joined_at FROM groups.members WHERE id = @first) WHERE group_id = @group AND id = ANY(@others)",
            connection);
        update.Parameters.AddWithValue("first", first);
        update.Parameters.AddWithValue("group", group);
        update.Parameters.AddWithValue("others", others);
        await update.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }

    /// <summary>Who question 231 promotes, read before the command: earliest joined, then lowest id, active, with an account.</summary>
    private async Task<Guid> OldestOtherActiveMemberAsync(Guid group, Guid person) => await ScalarAsync<Guid>(
        "SELECT id FROM groups.members WHERE group_id = @group AND id <> @person AND status = 'active' AND user_id IS NOT NULL ORDER BY joined_at, id LIMIT 1",
        ("group", group),
        ("person", person));

    /// <summary>Every row of a person (account, profile, members, devices) as text.</summary>
    private Task<string> PersonRowsAsync(Guid user) => ScalarAsync<string>(
        """
        SELECT concat_ws('|',
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM identity.users t WHERE id = @user),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM identity.player_profiles t WHERE user_id = @user),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM groups.members t WHERE user_id = @user),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM notifications.push_devices t WHERE user_id = @user))
        """,
        ("user", user));

    /// <summary>Criterion 4: every row of this test's world (its users, groups, members, levels, invites, guests, devices, and the mark).</summary>
    private Task<string> WorldRowsAsync(GroupWorld world, Guid soloGroup, string uid) => ScalarAsync<string>(
        """
        SELECT concat_ws('|',
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM identity.users t WHERE id = ANY(@users)),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM identity.player_profiles t WHERE user_id = ANY(@users)),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM identity.deleted_accounts t WHERE subject_hash = @hash),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM groups.members t WHERE group_id = ANY(@groups)),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM groups.member_levels t WHERE member_id IN (SELECT id FROM groups.members WHERE group_id = ANY(@groups))),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM groups.invites t WHERE group_id = ANY(@groups)),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM groups.guests t WHERE group_id = ANY(@groups)),
            (SELECT string_agg(t::text, ',' ORDER BY t::text) FROM notifications.push_devices t WHERE user_id = ANY(@users)))
        """,
        ("users", world.Users.Values.ToArray()),
        ("groups", new[] { world.GroupId, world.OtherGroupId, soloGroup }),
        ("hash", Hash(uid)));

    private async Task<long> CountAsync(string sql, object? value = null) =>
        await ScalarAsync<long>(sql, value is null ? [] : [("id", value)]);

    private async Task<T> ScalarAsync<T>(string sql, params (string Name, object Value)[] parameters)
    {
        await using var connection = new NpgsqlConnection(api.ConnectionString);
        await connection.OpenAsync(TestContext.Current.CancellationToken);
        await using var command = new NpgsqlCommand(sql, connection);
        foreach (var (name, value) in parameters)
        {
            command.Parameters.AddWithValue(name, value);
        }

        return (T)(await command.ExecuteScalarAsync(TestContext.Current.CancellationToken))!;
    }
}
