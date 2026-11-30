using Sacou.Modules.Groups.Domain.Groups;
using Sacou.Modules.Groups.Domain.Guests;
using Sacou.Modules.Groups.Domain.Invites;
using Sacou.Modules.Groups.Domain.Members;
using Sacou.Shared.Members;
using Xunit;

namespace Sacou.Modules.Groups.Tests.Domain;

/// <summary>
/// E6.10, S1: only the active admin deletes, judged on the aggregate under the lock; the valid invites are revoked and the
/// guests without an account are removed with their names; the members with an account stay active.
/// </summary>
public sealed class DeleteGroupTests
{
    private static readonly DateTimeOffset Later = GroupBuilder.Now.AddHours(1);
    private static readonly GuestProfile Leo = new(GuestName.Create("Léo").Value, GuestPosition.Libero);

    [Fact]
    public void Admin_MarksTheGroup_WithTheirMemberAndTheTime()
    {
        var world = GroupBuilder.WithFounder();
        var coAdmin = world.Add(GroupRole.CoAdmin);
        var player = world.Add(GroupRole.Player);

        var change = world.Group.Delete(world.Founder.Id, Later).Value;

        Assert.Equal(new GroupDeletion(world.Founder.Id, Later), change.Deletion);
        Assert.Equal(change.Deletion, change.Group.Deletion);
        Assert.True(change.Group.IsDeleted);
        Assert.False(change.IsEmpty);
        Assert.Empty(change.ChangedMembers);
        Assert.Equal([world.Founder, coAdmin, player], change.Group.ActiveMembers);
    }

    /// <summary>A group without invites nor guests still writes the mark: the change is never empty.</summary>
    [Fact]
    public void Admin_Alone_StillWritesTheMark()
    {
        var world = GroupBuilder.WithFounder();

        var change = world.Group.Delete(world.Founder.Id, Later).Value;

        Assert.False(change.IsEmpty);
        Assert.Empty(change.ChangedInvites);
        Assert.Empty(change.RemovedGuests);
    }

    [Theory]
    [InlineData(Role.CoAdmin)]
    [InlineData(Role.Scorekeeper)]
    [InlineData(Role.Player)]
    public void AnyOtherRole_IsForbidden(Role role)
    {
        var world = GroupBuilder.WithFounder();
        var actor = world.Add(role.ToDomain());

        Assert.Equal(GroupErrors.Forbidden, world.Group.Delete(actor.Id, Later).Error);
    }

    /// <summary>An admin who left or was removed after the access filter, or a member of another group, is not a member here.</summary>
    [Theory]
    [InlineData(Status.Left)]
    [InlineData(Status.Removed)]
    public void InactiveAdmin_IsNotFound(Status status)
    {
        var world = GroupBuilder.WithFounder();
        var former = world.Add(GroupRole.Admin, status.ToDomain());

        Assert.Equal(GroupErrors.GroupNotFound, world.Group.Delete(former.Id, Later).Error);
        Assert.Equal(GroupErrors.GroupNotFound, world.Group.Delete(MemberId.New(Later), Later).Error);
    }

    /// <summary>A group that already lost its admin (E3.16) is deleted by nobody: the co-admin still lacks the permission.</summary>
    [Fact]
    public void GroupWithoutAdmin_IsDeletedByNobody()
    {
        var world = GroupBuilder.WithFounder();
        var coAdmin = world.Add(GroupRole.CoAdmin);
        world.Replace(world.Founder.Leave(GroupBuilder.Now));

        Assert.Equal(GroupErrors.Forbidden, world.Group.Delete(coAdmin.Id, Later).Error);
    }

    [Fact]
    public void ValidInvites_AreRevokedAtTheDeletion_AndDeadOnesStayAsTheyWere()
    {
        var world = GroupBuilder.WithFounder();
        var valid = CreateInvite(world);
        var revoked = CreateInvite(world);
        world.Replace(world.Group.RevokeInvite(world.Founder.Id, revoked, GroupBuilder.Now).Value.Group);
        var expired = new GroupInvite(InviteId.New(GroupBuilder.Now), Hash(), world.Founder.Id, MemberType.DropIn, GroupBuilder.Now, GroupBuilder.Now, null, 0);
        world.Replace(world.Group with { Invites = world.Group.Invites.Add(expired) });

        var change = world.Group.Delete(world.Founder.Id, Later).Value;

        var written = Assert.Single(change.ChangedInvites);
        Assert.Equal((valid, Later), (written.Id, written.RevokedAt!.Value));
        Assert.Equal(GroupBuilder.Now, change.Group.Invites.Single(invite => invite.Id == revoked).RevokedAt);
        Assert.Equal(expired, change.Group.Invites.Single(invite => invite.Id == expired.Id));
        Assert.All(change.Group.Invites, invite => Assert.False(invite.IsValidAt(Later)));
    }

    [Fact]
    public void Guests_AreRemovedWithTheirNames_AndMembersWithAnAccountStayActive()
    {
        var world = GroupBuilder.WithFounder();
        var player = world.Add(GroupRole.Player);
        var first = AddGuest(world);
        var second = AddGuest(world);

        var change = world.Group.Delete(world.Founder.Id, Later).Value;

        Assert.Equal([first, second], change.RemovedGuests);
        Assert.Equal([first, second], change.ChangedMembers.Select(member => member.Id));
        Assert.All(change.ChangedMembers, member => Assert.Equal((MembershipStatus.Removed, (DateTimeOffset?)Later), (member.Status, member.LeftAt)));
        Assert.Empty(change.Group.Guests);
        Assert.Equal([world.Founder.Id, player.Id], change.Group.ActiveMembers.Select(member => member.Id));
    }

    private static MemberId AddGuest(GroupBuilder world)
    {
        var admission = world.Group.AddGuest(world.Founder.Id, Guid.NewGuid(), Leo, level: null, GroupBuilder.Now).Value;
        world.Replace(admission.Change.Group);
        return admission.Guest.MemberId;
    }

    private static InviteId CreateInvite(GroupBuilder world)
    {
        var id = InviteId.New(GroupBuilder.Now);
        world.Replace(world.Group.CreateInvite(world.Founder.Id, id, Hash(), MemberType.DropIn, regularsEnabled: true, GroupBuilder.Now).Value.Group);
        return id;
    }

    private static InviteTokenHash Hash() =>
        InviteTokenHash.From(Guid.NewGuid().ToByteArray().Concat(Guid.NewGuid().ToByteArray()).ToArray());
}
