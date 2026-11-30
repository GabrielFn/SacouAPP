using Sacou.Shared.Members;

namespace Sacou.Modules.Groups.Domain.Members;

/// <summary>
/// A person in a group (glossary: "Membro do grupo"). <see cref="UserId"/> is null only for a guest without
/// an account (E3.5). <see cref="LeftAt"/> is set exactly when the member is not active. A member who leaves
/// or is removed keeps the row and the role it had, for the history; coming back is always as a player.
/// </summary>
internal sealed record GroupMember(
    MemberId Id,
    UserId? UserId,
    GroupRole Role,
    MemberType Type,
    MembershipStatus Status,
    DateTimeOffset JoinedAt,
    DateTimeOffset? LeftAt)
{
    public bool IsActive => Status == MembershipStatus.Active;

    public bool IsActiveAdmin => IsActive && Role == GroupRole.Admin;

    public bool HasAccount => UserId is not null;

    public static GroupMember Founder(UserId user, DateTimeOffset now) =>
        new(MemberId.New(now), user, GroupRole.Admin, MemberType.DropIn, MembershipStatus.Active, now, LeftAt: null);

    /// <summary>
    /// Someone new, through a way in: a player, with the type of that way (the invite's, or avulso through the
    /// link of a round; ADR 0090, door 4). The admin may promote them or change the type later.
    /// </summary>
    public static GroupMember Joining(UserId user, MemberType type, DateTimeOffset now) =>
        new(MemberId.New(now), user, GroupRole.Player, type, MembershipStatus.Active, now, LeftAt: null);

    /// <summary>A guest without an account (ADR 0053, D1): a player and a drop-in for ever, with a member id of its own.</summary>
    public static GroupMember Guest(DateTimeOffset now) =>
        new(MemberId.New(now), UserId: null, GroupRole.Player, MemberType.DropIn, MembershipStatus.Active, now, LeftAt: null);

    /// <summary>
    /// Someone who left, back through a way in: the same id, so the same history, but as a new player with the
    /// type of that way (ADR 0090). A role is never restored, so an admin who left never comes back an admin (ADR 0040, D9).
    /// </summary>
    public GroupMember Return(MemberType type, DateTimeOffset now) => this with
    {
        Role = GroupRole.Player,
        Type = type,
        Status = MembershipStatus.Active,
        JoinedAt = now,
        LeftAt = null,
    };

    public GroupMember Leave(DateTimeOffset now) => this with { Status = MembershipStatus.Left, LeftAt = now };

    public GroupMember Remove(DateTimeOffset now) => this with { Status = MembershipStatus.Removed, LeftAt = now };
}
