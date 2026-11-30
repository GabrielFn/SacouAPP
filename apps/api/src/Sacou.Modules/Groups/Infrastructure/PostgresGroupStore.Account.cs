using Microsoft.EntityFrameworkCore;
using Sacou.Modules.Groups.Domain.Groups;
using Sacou.Modules.Groups.Domain.Members;

namespace Sacou.Modules.Groups.Infrastructure;

/// <summary>
/// The person's own account data (E3.16): the reads by <c>user_id</c>, without a lock, and the erasure of the account,
/// under the locks of every group the person is in.
/// </summary>
internal sealed partial class PostgresGroupStore
{
    /// <summary>Passes of the erasure before giving up on a person who keeps joining groups; each pass is one transaction.</summary>
    private const int MaxErasureAttempts = 3;

    /// <summary>Ignores the filter of deleted groups on purpose (E6.10, door 3): the person's own data keeps every membership.</summary>
    public async Task<IReadOnlyList<AccountMembership>> ListMembershipsOfUserAsync(UserId user, CancellationToken cancellationToken)
    {
        var rows = await database.Members.AsNoTracking().IgnoreQueryFilters()
            .Where(member => member.UserId == user.Value)
            .Join(
                database.Groups.AsNoTracking().IgnoreQueryFilters(),
                member => member.GroupId,
                group => group.Id,
                (member, group) => new { member, group.Name, Deleted = group.DeletedAt != null })
            .OrderBy(pair => pair.member.JoinedAt).ThenBy(pair => pair.member.Id)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return [.. rows.Select(pair => new AccountMembership(
            new GroupId(pair.member.GroupId), RowMapping.ToName(pair.Name), RowMapping.ToMember(pair.member), pair.Deleted))];
    }

    /// <summary>The members with the name of their group, in the order they joined: the person's live groups.</summary>
    private async Task<IReadOnlyList<(GroupId GroupId, GroupName Name, GroupMember Member)>> WithGroupNamesAsync(
        IQueryable<MemberRow> members, CancellationToken cancellationToken)
    {
        var rows = await members
            .Join(database.Groups.AsNoTracking(), member => member.GroupId, group => group.Id, (member, group) => new { member, group.Name })
            .OrderBy(pair => pair.member.JoinedAt).ThenBy(pair => pair.member.Id)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        return [.. rows.Select(pair => (new GroupId(pair.member.GroupId), RowMapping.ToName(pair.Name), RowMapping.ToMember(pair.member)))];
    }

    public async Task<IReadOnlyList<Group>> ListGroupsWhereActiveAdminAsync(UserId user, CancellationToken cancellationToken)
    {
        var admin = ColumnValues.Roles[GroupRole.Admin];
        var groups = await ActiveMembers()
            .Where(member => member.UserId == user.Value && member.Role == admin)
            .Join(database.Groups.AsNoTracking(), member => member.GroupId, group => group.Id, (member, group) => group)
            .OrderBy(group => group.Id)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        if (groups.Count == 0)
        {
            return [];
        }

        Guid[] ids = [.. groups.Select(group => group.Id)];
        var members = await database.Members.AsNoTracking()
            .Where(member => ids.Contains(member.GroupId))
            .OrderBy(member => member.JoinedAt).ThenBy(member => member.Id)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var byGroup = members.ToLookup(member => member.GroupId);
        return [.. groups.Select(group => new Group(
            new GroupId(group.Id), RowMapping.ToName(group.Name), group.CreatedAt, [.. byGroup[group.Id].Select(RowMapping.ToMember)]))];
    }

    public async Task<IReadOnlyList<GroupId>> EraseAccountAsync(
        UserId user, Func<Group, bool> isBlocker, Func<Group, GroupChange> erase, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(isBlocker);
        ArgumentNullException.ThrowIfNull(erase);
        for (var attempt = 1; ; attempt++)
        {
            if (await TryEraseAccountAsync(user, isBlocker, erase, cancellationToken).ConfigureAwait(false) is { } blocking)
            {
                return blocking;
            }

            if (attempt == MaxErasureAttempts)
            {
                throw new InvalidOperationException("The person kept joining groups during the account erasure.");
            }
        }
    }

    /// <summary>
    /// One pass of <see cref="EraseAccountAsync"/>, or null when the person joined a group while this pass waited for
    /// the person's lock (an acceptance or a creation commits while holding it): that group cannot be locked now,
    /// after the person, so the pass writes nothing and the next one takes the group in order.
    /// </summary>
    private async Task<IReadOnlyList<GroupId>?> TryEraseAccountAsync(
        UserId user, Func<Group, bool> isBlocker, Func<Group, GroupChange> erase, CancellationToken cancellationToken)
    {
        var transaction = await database.Database.BeginTransactionAsync(cancellationToken).ConfigureAwait(false);
        await using (transaction.ConfigureAwait(false))
        {
            var groups = await LockGroupsOfAsync(user, cancellationToken).ConfigureAwait(false);
            await LockPersonAsync(user, cancellationToken).ConfigureAwait(false);
            if (await JoinedMeanwhileAsync(user, groups, cancellationToken).ConfigureAwait(false))
            {
                return null;
            }

            List<GroupId> blocking = [.. groups.Where(isBlocker).Select(group => group.Id)];
            if (blocking.Count > 0)
            {
                return blocking;
            }

            foreach (var group in groups)
            {
                var change = erase(group);
                if (!change.IsEmpty)
                {
                    Write(group, change);
                }
            }

            Guid[] members = [.. groups.SelectMany(group => group.Members).Where(member => member.UserId == user).Select(member => member.Id.Value)];
            await database.MemberLevels.Where(level => members.Contains(level.MemberId)).ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
            // E6.6: the reports the person made and the ones about them go too, in both erasure modes.
            await database.ContentReports
                .Where(report => members.Contains(report.ReporterMemberId) || (report.ReportedMemberId != null && members.Contains(report.ReportedMemberId.Value)))
                .ExecuteDeleteAsync(cancellationToken).ConfigureAwait(false);
            await database.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
            await transaction.CommitAsync(cancellationToken).ConfigureAwait(false);
            return [];
        }
    }

    /// <summary>
    /// A member of the person in a group this pass did not lock, committed while the pass waited for the person's lock.
    /// Deleted groups count: the pass locked them too (E6.10).
    /// </summary>
    private async Task<bool> JoinedMeanwhileAsync(UserId user, IReadOnlyList<Group> locked, CancellationToken cancellationToken)
    {
        Guid[] known = [.. locked.Select(group => group.Id.Value)];
        return await database.Members.AsNoTracking().IgnoreQueryFilters()
            .AnyAsync(member => member.UserId == user.Value && !known.Contains(member.GroupId), cancellationToken).ConfigureAwait(false);
    }

    /// <summary>
    /// Ascending id order, so two erasures, or an erasure and a write of one group, never wait on each other in a
    /// cycle. A group the person joins after the first read is left for the next pass or the sweep (ADR 0056, D7):
    /// locking it after the person's lock could close a cycle with an acceptance, which takes the group first.
    /// </summary>
    private async Task<IReadOnlyList<Group>> LockGroupsOfAsync(UserId user, CancellationToken cancellationToken)
    {
        var ids = await database.Members.AsNoTracking().IgnoreQueryFilters()
            .Where(member => member.UserId == user.Value)
            .Select(member => member.GroupId).Distinct().OrderBy(id => id)
            .ToListAsync(cancellationToken).ConfigureAwait(false);
        var groups = new List<Group>(ids.Count);
        foreach (var id in ids)
        {
            if (await LockAndLoadIncludingDeletedAsync(new GroupId(id), cancellationToken).ConfigureAwait(false) is { } group)
            {
                groups.Add(group);
            }
        }

        return groups;
    }

    /// <summary>
    /// The one lock that takes a deleted group (E6.10, door 2): without it, <see cref="JoinedMeanwhileAsync"/> would
    /// find the person's member in a group no pass can lock, and the erasure would give up with the user id written.
    /// </summary>
    private async Task<Group?> LockAndLoadIncludingDeletedAsync(GroupId group, CancellationToken cancellationToken) =>
        await GroupRowLock.TryLockIncludingDeletedAsync(database, group, cancellationToken).ConfigureAwait(false)
            ? await LoadLockedAsync(group, cancellationToken).ConfigureAwait(false)
            : null;
}
