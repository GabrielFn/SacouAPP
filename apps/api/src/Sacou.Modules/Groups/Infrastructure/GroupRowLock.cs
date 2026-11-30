using Microsoft.EntityFrameworkCore;
using Sacou.Modules.Groups.Domain.Groups;

namespace Sacou.Modules.Groups.Infrastructure;

/// <summary>
/// The lock of every member and level write (ADR 0040, D8): <c>SELECT ... FOR UPDATE</c> on the group row, in the
/// caller's explicit transaction (EF opens none for raw SQL, and without one the lock would hold nothing).
/// </summary>
internal static class GroupRowLock
{
    /// <summary>
    /// False when the group does not exist or was deleted (E6.10, door 2); then nothing is locked. Postgres, in READ
    /// COMMITTED, checks the <c>WHERE</c> again after waiting for the lock, so a write that waited for the deletion
    /// finds no row.
    /// </summary>
    public static async Task<bool> TryLockAsync(GroupsDbContext database, GroupId group, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(database);
        var locked = await database.Database
            .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM groups.groups WHERE id = {group.Value} AND deleted_at IS NULL FOR UPDATE")
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return locked.Count > 0;
    }

    /// <summary>
    /// The same lock on a deleted group too. Only the account deletion takes it (ADR 0056, D7): the person's members
    /// in a deleted group lose their user id as in any other.
    /// </summary>
    public static async Task<bool> TryLockIncludingDeletedAsync(GroupsDbContext database, GroupId group, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(database);
        var locked = await database.Database
            .SqlQuery<Guid>($"SELECT id AS \"Value\" FROM groups.groups WHERE id = {group.Value} FOR UPDATE")
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return locked.Count > 0;
    }
}
