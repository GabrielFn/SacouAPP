import type { GroupRole, Member, MemberType } from "../../../services/api/sacou-api";
import type { MemberSheet } from "./member-actions";

/** The write of the member that is on its way: derived from the mutation, never stored (frontend.md, rule 1). */
export interface PendingMemberWrite {
  readonly memberId: string;
  readonly role?: GroupRole;
  readonly memberType?: MemberType;
}

function isFor(write: PendingMemberWrite | null, target: Member): write is PendingMemberWrite {
  return write !== null && write.memberId === target.memberId;
}

/** The role the row shows: the one being saved while the write is pending, else the cached one. */
export function shownRole(target: Member, write: PendingMemberWrite | null): GroupRole {
  return isFor(write, target) && write.role !== undefined ? write.role : target.role;
}

/** The type the row shows: the one being saved while the write is pending, else the cached one. */
export function shownType(target: Member, write: PendingMemberWrite | null): MemberType {
  return isFor(write, target) && write.memberType !== undefined
    ? write.memberType
    : target.memberType;
}

/** The sheet 19c with the pending role and type already marked (no write in the cache). */
export function shownSheet(
  sheet: MemberSheet | null,
  write: PendingMemberWrite | null,
): MemberSheet | null {
  if (sheet === null || !isFor(write, sheet.target)) return sheet;
  const role = shownRole(sheet.target, write);
  return {
    ...sheet,
    target: { ...sheet.target, role, memberType: shownType(sheet.target, write) },
    roles:
      sheet.roles === null
        ? null
        : sheet.roles.map((chip) => ({
            role: chip.role,
            state:
              chip.role === role ? "current" : chip.state === "current" ? "enabled" : chip.state,
          })),
  };
}
