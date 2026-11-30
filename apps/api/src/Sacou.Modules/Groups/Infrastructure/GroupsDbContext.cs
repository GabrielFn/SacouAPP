using Microsoft.EntityFrameworkCore;

namespace Sacou.Modules.Groups.Infrastructure;

/// <summary>The Groups tables, in the <c>groups</c> schema. One context per module (ADR 0037).</summary>
internal sealed class GroupsDbContext(DbContextOptions<GroupsDbContext> options) : DbContext(options)
{
    public const string Schema = "groups";
    public const string MigrationsHistoryTable = "__ef_migrations_history";

    public DbSet<GroupRow> Groups => Set<GroupRow>();

    public DbSet<MemberRow> Members => Set<MemberRow>();

    public DbSet<InviteRow> Invites => Set<InviteRow>();

    public DbSet<GroupSettingsRow> GroupSettings => Set<GroupSettingsRow>();

    public DbSet<SavedTemplateRow> SavedTemplates => Set<SavedTemplateRow>();

    public DbSet<MemberLevelRow> MemberLevels => Set<MemberLevelRow>();

    public DbSet<GuestRow> Guests => Set<GuestRow>();

    public DbSet<ContentReportRow> ContentReports => Set<ContentReportRow>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.ApplyConfiguration(new GroupConfiguration());
        modelBuilder.ApplyConfiguration(new MemberConfiguration());
        modelBuilder.ApplyConfiguration(new InviteConfiguration());
        modelBuilder.ApplyConfiguration(new GroupSettingsConfiguration());
        modelBuilder.ApplyConfiguration(new SavedTemplateConfiguration());
        modelBuilder.ApplyConfiguration(new MemberLevelConfiguration());
        modelBuilder.ApplyConfiguration(new GuestConfiguration());
        modelBuilder.ApplyConfiguration(new ContentReportConfiguration());
        HideDeletedGroups(modelBuilder);
    }

    /// <summary>
    /// Door 3 of E6.10: a deleted group is a missing group for every read, and so is each member of it. The few reads
    /// that must see one call <c>IgnoreQueryFilters()</c>, on a closed list (the account deletion, ADR 0089). The
    /// filter also holds for <c>ExecuteUpdate</c>, so a rename that lands after the deletion changes nothing.
    /// </summary>
    private void HideDeletedGroups(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<GroupRow>().HasQueryFilter(group => group.DeletedAt == null);
        modelBuilder.Entity<MemberRow>().HasQueryFilter(member =>
            Set<GroupRow>().Any(group => group.Id == member.GroupId && group.DeletedAt == null));
    }
}
