using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sacou.Modules.Groups.Domain.Groups;

namespace Sacou.Modules.Groups.Infrastructure;

/// <summary>
/// <c>groups.groups</c>: id, name, creation time and the mark of a deletion (E6.10). 60 text elements fit in 240 code points, which the
/// domain also enforces; the fine rule is the domain's (ADR 0040, D6).
/// </summary>
internal sealed class GroupConfiguration : IEntityTypeConfiguration<GroupRow>
{
    public const string Table = "groups";
    public const string NameLengthCheck = "ck_groups_name_length";
    public const string DeletedCheck = "ck_groups_deleted";

    private const string TimestampType = "timestamp with time zone";

    public void Configure(EntityTypeBuilder<GroupRow> builder)
    {
        builder.ToTable(Table, table =>
        {
            table.HasCheckConstraint(NameLengthCheck, $"char_length(name) BETWEEN 1 AND {GroupName.MaxCodePoints}");
            table.HasCheckConstraint(DeletedCheck, "(deleted_at IS NULL) = (deleted_by_member_id IS NULL)");
        });
        builder.HasKey(group => group.Id).HasName("pk_groups");
        builder.Property(group => group.Id).HasColumnName("id").ValueGeneratedNever();
        builder.Property(group => group.Name).HasColumnName("name").HasColumnType("text");
        builder.Property(group => group.CreatedAt).HasColumnName("created_at").HasColumnType(TimestampType);
        builder.Property(group => group.DeletedAt).HasColumnName("deleted_at").HasColumnType(TimestampType);
        builder.Property(group => group.DeletedByMemberId).HasColumnName("deleted_by_member_id");
    }
}
