using Sacou.Modules.Groups.Domain.Groups;
using Sacou.Modules.Groups.Domain.Invites;
using Sacou.Modules.Groups.Domain.Members;
using Sacou.Modules.Groups.Domain.Permissions;
using Sacou.Shared.Members;
using Xunit;
using R = Sacou.Modules.Groups.Tests.Domain.Role;

namespace Sacou.Modules.Groups.Tests.Domain;

/// <summary>
/// E6.12, S7 (ADR 0090): the invite carries the type whoever comes in gets. Criteria 41 to 45 and the revocation of
/// both kinds of link; the round link stays avulso in <see cref="JoinAsDropInTests"/>.
/// </summary>
public sealed class InviteMemberTypeTests
{
    private static readonly DateTimeOffset Later = GroupBuilder.Now.AddHours(1);

    /// <summary>Criterion 41: a mensalista link needs <c>ChangeMemberType</c> on top of <c>ManageInvites</c>, read from the table.</summary>
    [Theory]
    [InlineData(R.Admin)]
    [InlineData(R.CoAdmin)]
    [InlineData(R.Scorekeeper)]
    [InlineData(R.Player)]
    public void CreateInvite_FollowsThePermissionTable_ForEachType(R role)
    {
        var world = GroupBuilder.WithFounder();
        var actor = role == R.Admin ? world.Founder : world.Add(role.ToDomain());
        var manages = RolePermissions.Allows(actor.Role, GroupPermission.ManageInvites);
        var marksRegular = manages && RolePermissions.Allows(actor.Role, GroupPermission.ChangeMemberType);

        var regular = world.Group.CreateInvite(actor.Id, InviteId.New(Later), Hash(), MemberType.Regular, regularsEnabled: true, Later);
        var dropIn = world.Group.CreateInvite(actor.Id, InviteId.New(Later), Hash(), MemberType.DropIn, regularsEnabled: true, Later);

        Assert.Equal(marksRegular, regular.IsSuccess);
        Assert.Equal(manages, dropIn.IsSuccess);
        Assert.Equal(marksRegular ? null : GroupErrors.Forbidden, regular.IsFailure ? regular.Error : null);
        Assert.Equal(MemberType.Regular, regular.IsSuccess ? Assert.Single(regular.Value.ChangedInvites).MemberType : MemberType.Regular);
        Assert.Equal(MemberType.DropIn, dropIn.IsSuccess ? Assert.Single(dropIn.Value.ChangedInvites).MemberType : MemberType.DropIn);
    }

    /// <summary>Today the admin and the co-admin hold both permissions: the table, spelled out, so a change to it shows here.</summary>
    [Theory]
    [InlineData(R.Admin, true)]
    [InlineData(R.CoAdmin, true)]
    [InlineData(R.Scorekeeper, false)]
    [InlineData(R.Player, false)]
    public void CreateInvite_Regular_TodayIsForAdminAndCoAdmin(R role, bool allowed)
    {
        var world = GroupBuilder.WithFounder();
        var actor = role == R.Admin ? world.Founder : world.Add(role.ToDomain());

        Assert.Equal(allowed, world.Group.CreateInvite(actor.Id, InviteId.New(Later), Hash(), MemberType.Regular, regularsEnabled: true, Later).IsSuccess);
    }

    /// <summary>
    /// Criterion 41 with the table swapped: a role that manages invites but does not mark mensalistas gets the avulso
    /// link and not the mensalista one. The real table has no such role today, so only this seam makes the check reachable.
    /// </summary>
    [Fact]
    public void CreateInvite_Regular_NeedsChangeMemberType_OnTopOfManageInvites()
    {
        var world = GroupBuilder.WithFounder();
        var player = world.Add(GroupRole.Player);
        Func<GroupRole, GroupPermission, bool> invitesOnly = (role, permission) =>
            role == GroupRole.Player && permission == GroupPermission.ManageInvites;

        var regular = world.Group.CreateInvite(player.Id, InviteId.New(Later), Hash(), MemberType.Regular, regularsEnabled: true, Later, invitesOnly);
        var dropIn = world.Group.CreateInvite(player.Id, InviteId.New(Later), Hash(), MemberType.DropIn, regularsEnabled: true, Later, invitesOnly);

        Assert.Equal(GroupErrors.Forbidden, regular.Error);
        Assert.Equal(MemberType.DropIn, Assert.Single(dropIn.Value.ChangedInvites).MemberType);
    }

    /// <summary>ADR 0090, D3a: with mensalistas off there is no mensalista link to hand out; the avulso one still works.</summary>
    [Fact]
    public void CreateInvite_Regular_IsRefused_WhenRegularsAreOff()
    {
        var world = GroupBuilder.WithFounder();

        var regular = world.Group.CreateInvite(world.Founder.Id, InviteId.New(Later), Hash(), MemberType.Regular, regularsEnabled: false, Later);
        var dropIn = world.Group.CreateInvite(world.Founder.Id, InviteId.New(Later), Hash(), MemberType.DropIn, regularsEnabled: false, Later);

        Assert.Equal(GroupErrors.RegularsDisabled, regular.Error);
        Assert.Equal(("groups.regulars-disabled", Sacou.Shared.Results.ErrorKind.Conflict), (regular.Error.Code, regular.Error.Kind));
        Assert.True(dropIn.IsSuccess);
    }

    /// <summary>Whoever may not make a mensalista link hears <c>groups.forbidden</c> first, whatever the switch.</summary>
    [Fact]
    public void CreateInvite_Regular_ByAScorekeeper_IsForbidden_EvenWithRegularsOff()
    {
        var world = GroupBuilder.WithFounder();
        var scorekeeper = world.Add(GroupRole.Scorekeeper);

        Assert.Equal(
            GroupErrors.Forbidden,
            world.Group.CreateInvite(scorekeeper.Id, InviteId.New(Later), Hash(), MemberType.Regular, regularsEnabled: false, Later).Error);
    }

    /// <summary>Criterion 42.</summary>
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void Accept_NewPerson_GetsTheInvitesType_AsPlayer(bool regularInvite)
    {
        var type = TypeOf(regularInvite);
        var (world, invite) = WithInvite(type);
        var person = new UserId(Guid.NewGuid());

        var change = world.Group.Accept(invite, person, personActiveGroups: 0, Later).Value;

        var joined = Assert.Single(change.ChangedMembers);
        Assert.Equal((GroupRole.Player, type, MembershipStatus.Active, Later), (joined.Role, joined.Type, joined.Status, joined.JoinedAt));
        Assert.Equal(1, Assert.Single(change.ChangedInvites).UseCount);
    }

    /// <summary>Criterion 43: back with the same id, as a player, with the invite's type and not the old one.</summary>
    [Theory]
    [InlineData(R.Admin, true, false)]
    [InlineData(R.Player, false, true)]
    public void Accept_LeftMember_ComesBackWithTheInvitesType(R oldRole, bool wasRegular, bool regularInvite)
    {
        var type = TypeOf(regularInvite);
        var (world, invite) = WithInvite(type);
        var left = world.Add(oldRole.ToDomain(), MembershipStatus.Left) with { Type = TypeOf(wasRegular) };
        world.Replace(left);

        var back = Assert.Single(world.Group.Accept(invite, left.UserId!.Value, 0, Later).Value.ChangedMembers);

        Assert.Equal((left.Id, GroupRole.Player, type, MembershipStatus.Active, Later), (back.Id, back.Role, back.Type, back.Status, back.JoinedAt));
    }

    /// <summary>Criterion 44 (question 269): an active member is untouched by any link, and no use is counted.</summary>
    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    public void Accept_ActiveMember_KeepsTheirType_AndCountsNoUse(bool isRegular, bool regularInvite)
    {
        var (world, invite) = WithInvite(TypeOf(regularInvite));
        var member = world.Add(GroupRole.Player) with { Type = TypeOf(isRegular) };
        world.Replace(member);

        var change = world.Group.Accept(invite, member.UserId!.Value, personActiveGroups: 1, Later).Value;

        Assert.True(change.IsEmpty);
        Assert.Equal(member, change.Group.ActiveMemberOf(member.UserId!.Value));
        Assert.Equal(0, change.Group.Invites.Single().UseCount);
    }

    /// <summary>Criterion 45: a mensalista link does not open the door to someone removed.</summary>
    [Fact]
    public void Accept_RemovedMember_IsRefused_EvenByARegularInvite()
    {
        var (world, invite) = WithInvite(MemberType.Regular);
        var removed = world.Add(GroupRole.Player, MembershipStatus.Removed);

        Assert.Equal(GroupErrors.MemberRemoved, world.Group.Accept(invite, removed.UserId!.Value, 0, Later).Error);
    }

    /// <summary>Criterion 46, with a mensalista link open in the group: the round link never borrows its type.</summary>
    [Fact]
    public void JoinAsDropIn_StaysDropIn_WithARegularInviteOpen()
    {
        var (world, _) = WithInvite(MemberType.Regular);

        var joined = Assert.Single(world.Group.JoinAsDropIn(new UserId(Guid.NewGuid()), 0, Later).Value.ChangedMembers);

        Assert.Equal((GroupRole.Player, MemberType.DropIn), (joined.Role, joined.Type));
    }

    /// <summary>Losing <c>ManageInvites</c> revokes the open links of both types.</summary>
    [Fact]
    public void ChangeRole_ToPlayer_RevokesBothTypesOfInvite()
    {
        var world = GroupBuilder.WithFounder();
        var coAdmin = world.Add(GroupRole.CoAdmin);
        var regular = CreateInvite(world, coAdmin.Id, MemberType.Regular);
        var dropIn = CreateInvite(world, coAdmin.Id, MemberType.DropIn);

        var change = world.Group.ChangeRole(world.Founder.Id, coAdmin.Id, GroupRole.Player, Later).Value;

        Assert.Equal(new HashSet<InviteId> { dropIn, regular }, change.ChangedInvites.Select(invite => invite.Id).ToHashSet());
        Assert.All(change.Group.Invites, invite => Assert.False(invite.IsValidAt(Later)));
    }

    private static MemberType TypeOf(bool regular) => regular ? MemberType.Regular : MemberType.DropIn;

    private static (GroupBuilder World, InviteId Invite) WithInvite(MemberType type)
    {
        var world = GroupBuilder.WithFounder();
        return (world, CreateInvite(world, world.Founder.Id, type));
    }

    private static InviteId CreateInvite(GroupBuilder world, MemberId creator, MemberType type)
    {
        var id = InviteId.New(GroupBuilder.Now);
        world.Replace(world.Group.CreateInvite(creator, id, Hash(), type, regularsEnabled: true, GroupBuilder.Now).Value.Group);
        return id;
    }

    private static InviteTokenHash Hash() => InviteTokenHash.From([.. Guid.NewGuid().ToByteArray(), .. Guid.NewGuid().ToByteArray()]);
}
