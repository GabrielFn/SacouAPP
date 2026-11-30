using System.Collections.Immutable;
using Sacou.Modules.Groups.Domain.Invites;
using Sacou.Modules.Groups.Domain.Members;
using Sacou.Modules.Groups.Domain.Permissions;
using Sacou.Shared.Members;
using Sacou.Shared.Results;

namespace Sacou.Modules.Groups.Domain.Groups;

/// <summary>
/// The deletion of the group (E6.10), judged on the aggregate loaded under the group lock like every member write
/// (ADR 0040, D8): an admin demoted after the access filter loses. The group is only marked; its members with an
/// account stay active, so the support can bring it back. What never comes back: every valid invite is revoked and
/// every active guest without an account is removed, with its name row (door 5 of the plan).
/// </summary>
internal sealed partial record Group
{
    public Result<GroupChange> Delete(MemberId actorId, DateTimeOffset now)
    {
        var actor = FindActive(actorId);
        if (actor is null)
        {
            return Result.Failure<GroupChange>(GroupErrors.GroupNotFound);
        }

        if (!RolePermissions.Allows(actor.Role, GroupPermission.DeleteGroup))
        {
            return Result.Failure<GroupChange>(GroupErrors.Forbidden);
        }

        ImmutableArray<GroupMember> removedGuests =
            [.. ActiveMembers.Where(member => !member.HasAccount).Select(member => member.Remove(now))];
        ImmutableArray<GroupInvite> revoked = [.. Invites.Where(invite => invite.IsValidAt(now)).Select(invite => invite.Revoke(now))];
        var deletion = new GroupDeletion(actor.Id, now);
        var deleted = this with
        {
            Members = [.. Members.Select(member => removedGuests.FirstOrDefault(guest => guest.Id == member.Id) ?? member)],
            Guests = Guests.RemoveAll(guest => removedGuests.Any(removed => removed.Id == guest.MemberId)),
            Deletion = deletion,
        };
        return Result.Success(deleted.WithInvites(revoked, removedGuests) with
        {
            RemovedGuests = [.. removedGuests.Select(guest => guest.Id)],
            Deletion = deletion,
        });
    }
}

/// <summary>The mark of a deleted group: who deleted it and when. Both are written together, or neither (door 1 of the plan).</summary>
internal sealed record GroupDeletion(MemberId DeletedBy, DateTimeOffset DeletedAt);
