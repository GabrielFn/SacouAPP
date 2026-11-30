using System.Net;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Npgsql;
using Sacou.Integration.Tests.Sessions;
using Xunit;
using A = Sacou.Integration.Tests.Groups.GroupActor;

namespace Sacou.Integration.Tests.Groups;

/// <summary>
/// E6.10, criterion 34: the support's SQL of <c>docs/operacao/restaurar-grupo.md</c>, read from the file itself, brings a
/// deleted group back with its members and rounds; the invites and the guests' names stay gone; a second run changes nothing.
/// </summary>
public sealed partial class GroupRestorationTests(IntegrationDatabase database) : IAsyncLifetime
{
    private const string SolutionFile = "Sacou.slnx";
    private const string Placeholder = "<id-do-grupo>";
    private const string InviteInvalid = "groups.invite-invalid";

    private readonly ApiWithDatabase api = new(database);

    public async ValueTask InitializeAsync() => await api.MigrateAsync();

    public async ValueTask DisposeAsync() => await api.DisposeAsync();

    [Fact]
    public async Task TheDocumentedSql_BringsTheGroupBack_WithoutItsInvitesNorGuests()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client, "Racha de Terça");
        var round = (await RoundCalls.CreateAsync(world))["roundId"]!.GetValue<string>();
        await GuestCalls.CreateAsync(world, "Canário");
        using (var deleted = await world.SendAsync(A.Admin, HttpMethod.Delete, world.GroupPath))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        }

        Assert.Equal(1, await RestoreAsync(world.GroupId));

        foreach (var actor in new[] { A.Admin, A.CoAdmin, A.Player })
        {
            using var opened = await world.SendAsync(actor, HttpMethod.Get, world.GroupPath);
            Assert.Equal(HttpStatusCode.OK, opened.StatusCode);
            using var rounds = await world.SendAsync(actor, HttpMethod.Get, RoundCalls.RoundsPath(world));
            Assert.Equal(HttpStatusCode.OK, rounds.StatusCode);
            Assert.Contains(round, await rounds.Content.ReadAsStringAsync(TestContext.Current.CancellationToken), StringComparison.Ordinal);
        }

        var (subject, _) = await world.RegisterPersonAsync();
        using var preview = await world.SendAsAsync(subject, HttpMethod.Post, GroupWorld.PreviewPath, GroupWorld.TokenBody(world.Invite.Token));
        Assert.Equal(HttpStatusCode.NotFound, preview.StatusCode);
        Assert.Equal(InviteInvalid, JsonNode.Parse(await preview.Content.ReadAsStringAsync(TestContext.Current.CancellationToken))!["code"]!.GetValue<string>());
        Assert.Equal(0L, await GuestCalls.CountAsync(api.ConnectionString, world.GroupId));
        Assert.Equal(0, await RestoreAsync(world.GroupId));
    }

    [Fact]
    public async Task TheDocumentedSql_NeverTouchesALiveGroup()
    {
        using var client = api.CreateClient();
        var world = await GroupWorld.CreateAsync(api, client);

        Assert.Equal(0, await RestoreAsync(world.GroupId));
    }

    /// <summary>The <c>UPDATE</c> block of the document, with the group's id in place of the placeholder, as the support runs it.</summary>
    private async Task<int> RestoreAsync(Guid groupId)
    {
        var document = await File.ReadAllTextAsync(
            Path.Combine(RepositoryRoot(), "docs", "operacao", "restaurar-grupo.md"), TestContext.Current.CancellationToken);
        var block = Assert.Single(SqlBlock().Matches(document).Select(match => match.Groups[1].Value), sql => sql.StartsWith("UPDATE", StringComparison.Ordinal));
        Assert.Contains(Placeholder, block, StringComparison.Ordinal);
        await using var connection = await MemberRows.OpenAsync(api.ConnectionString);
        await using var command = new NpgsqlCommand(block.Replace(Placeholder, groupId.ToString(), StringComparison.Ordinal), connection);
        return await command.ExecuteNonQueryAsync(TestContext.Current.CancellationToken);
    }

    private static string RepositoryRoot()
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, SolutionFile)))
        {
            directory = directory.Parent;
        }

        return directory?.FullName ?? throw new InvalidOperationException($"{SolutionFile} not found above the test folder.");
    }

    [GeneratedRegex(@"```sql\r?\n(.*?)\r?\n```", RegexOptions.Singleline | RegexOptions.CultureInvariant)]
    private static partial Regex SqlBlock();
}
