using Xunit;

namespace Sacou.Architecture.Tests;

/// <summary>Criterion 29 of E6.10: every read that steps around the filter of deleted groups is on the closed list.</summary>
public sealed class DeletedGroupReadTests
{
    [Fact]
    public void ReadsThatIgnoreTheDeletion_AreExactlyTheClosedList()
    {
        Assert.True(Directory.Exists(RepositoryFiles.ModulesDirectory), "The modules directory must exist for the rule to mean anything.");

        ViolationAssert.None(DeletedGroupReadRules.Violations(DeletedGroupReadRules.UsesIn(RepositoryFiles.ModulesDirectory)));
    }

    [Theory]
    [InlineData("        var rows = await database.Members.AsNoTracking().IgnoreQueryFilters().ToListAsync();")]
    [InlineData("""            .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM groups.members WHERE group_id = {id}")""")]
    [InlineData("""            WHERE EXISTS (SELECT 1 FROM "groups"."groups" g JOIN groups.members m ON m.group_id = g.id)""")]
    public void PlantedReadOutsideTheList_IsFound(string planted)
    {
        string[] source = ["internal sealed class Planted", "{", "    public async Task<int> CountEveryoneAsync(Guid id)", "    {", planted, "    }", "}"];

        var uses = DeletedGroupReadRules.Uses("Groups/Infrastructure/Planted.cs", source);

        Assert.Contains("Groups/Infrastructure/Planted.cs: CountEveryoneAsync", uses);
        Assert.Contains("not on the closed list: Groups/Infrastructure/Planted.cs: CountEveryoneAsync", DeletedGroupReadRules.Violations([.. DeletedGroupReadRules.Allowed, .. uses]));
    }

    [Fact]
    public void CommentsAndOtherTables_AreNotUses()
    {
        string[] source =
        [
            "    /// <summary>Reads <c>groups.members</c> and calls IgnoreQueryFilters() in a comment.</summary>",
            "    private Task<int> CountAsync() => database.Database.SqlQuery<int>($\"SELECT count(*) FROM groups.invites\");",
            "    // FROM groups.groups",
        ];

        Assert.Empty(DeletedGroupReadRules.Uses("Groups/Planted.cs", source));
    }

    [Fact]
    public void AnEntryNoLongerUsed_IsReported()
    {
        var uses = DeletedGroupReadRules.Allowed.Skip(1).ToList();

        Assert.Equal([$"on the list but not used: {DeletedGroupReadRules.Allowed[0]}"], DeletedGroupReadRules.Violations(uses));
    }
}
