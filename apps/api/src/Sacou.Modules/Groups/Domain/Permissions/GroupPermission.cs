namespace Sacou.Modules.Groups.Domain.Permissions;

/// <summary>What a role may do in its group. Each group route declares exactly one (ADR 0040, docs/dominio/grupos.md).</summary>
internal enum GroupPermission
{
    ViewGroup,
    RenameGroup,
    ManageInvites,
    ChangeMemberType,
    AssignBasicRole,
    AssignAdminRole,
    RemoveMember,
    RemoveAdmin,
    Leave,
    ManageSettings,
    ManageRounds,
    RespondAttendance,

    /// <summary>Reads and writes the admin's private level of each member (ADR 0047, ADR 0051 D8).</summary>
    ManageMemberLevels,

    /// <summary>Adds a guest without an account and corrects its name and position (ADR 0053, D7).</summary>
    ManageGuests,

    /// <summary>Draws the teams of a round with the private levels (ADR 0055): the answer carries them.</summary>
    DrawTeams,

    /// <summary>Writes the court stream of a round (ADR 0046, decision 2; ADR 0060, D5): the scorekeeper's one extra.</summary>
    WriteCourt,

    /// <summary>Reports a member's name or the group's name and venue to the Sacou (E6.6): every active member, any role.</summary>
    ReportContent,

    /// <summary>Deletes the group for every member (E6.10): only the admin.</summary>
    DeleteGroup,
}
