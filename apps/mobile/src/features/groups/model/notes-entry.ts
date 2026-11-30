import type { GroupRole, Member, MemberLevel } from "../../../services/api/sacou-api";
import { canManageLevels } from "./member-actions";
import { pendingReviews } from "./member-levels";

/** With only one member there is nobody to balance: the draw notes never call for attention (UX4). */
const MIN_MEMBERS_FOR_NOTES = 2;

/** What the group screen and screen 19 have read; `undefined` while a read loads or has failed. */
export interface NotesEntryInput {
  readonly role: GroupRole | undefined;
  /** `draw.enabled` of the group settings. */
  readonly drawEnabled: boolean | undefined;
  readonly activeMembers: number | undefined;
  /** How many draw notes wait for the admin (`pendingReviews`). */
  readonly pending: number | undefined;
}

/**
 * How many draw notes the line of the group screen and the strip of screen 19 announce, or `null` when
 * they do not show (E6.12, criteria 61 and 64): only for who can rate, with the draw on, 2 or more members
 * and something to check. A read that is loading or failed shows nothing, so it never appears and goes
 * away. Computed each render from the cache (frontend.md, rule 1).
 */
export function notesEntry({
  role,
  drawEnabled,
  activeMembers,
  pending,
}: NotesEntryInput): number | null {
  if (role === undefined || !canManageLevels(role)) return null;
  if (drawEnabled !== true || activeMembers === undefined || pending === undefined) return null;
  return activeMembers >= MIN_MEMBERS_FOR_NOTES && pending > 0 ? pending : null;
}

/** `pendingReviews` once both reads arrived; `undefined` while either is loading or failed. */
export function pendingCount(
  members: readonly Member[] | undefined,
  levels: readonly MemberLevel[] | undefined,
): number | undefined {
  return members === undefined || levels === undefined
    ? undefined
    : pendingReviews(members, levels).length;
}

/**
 * The pending draw notes of one round (criteria 67 and 68): who has no checked note, with an account or
 * without, among the confirmed of the round (the same list the draw request sends, `confirmedOf`). A pending
 * member outside that list does not count.
 */
export function pendingInRound(
  members: readonly Member[],
  levels: readonly MemberLevel[],
  confirmed: readonly string[],
): readonly Member[] {
  const inRound = new Set(confirmed);
  return pendingReviews(members, levels).filter((member) => inRound.has(member.memberId));
}
