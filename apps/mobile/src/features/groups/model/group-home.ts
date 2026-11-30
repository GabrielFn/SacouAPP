import type { GroupRole } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { organizes } from "./groups-list.selectors";

const { groupRounds } = strings.rounds;

/** A group that has only its creator and no round yet is "just created" (E6.12, criterion 10). */
const JUST_CREATED_MEMBERS = 1;

/** What the group screen has read; `undefined` while a read has not answered or has failed. */
export interface FirstStepsInput {
  readonly role: GroupRole | undefined;
  readonly activeMembers: number | undefined;
  /** Every round of the group, canceled ones included. */
  readonly roundCount: number | undefined;
}

/**
 * Whether the card "Grupo criado. Agora:" shows: only for who organizes, with 1 member and no round of any
 * state. Computed on each render from the two reads the screen already has, never stored (frontend.md,
 * rule 1); a read that is loading or failed shows no card, so it never appears and goes away.
 */
export function groupFirstSteps({ role, activeMembers, roundCount }: FirstStepsInput): boolean {
  if (role === undefined || activeMembers === undefined || roundCount === undefined) return false;
  return organizes(role) && activeMembers === JUST_CREATED_MEMBERS && roundCount === 0;
}

/** "14 no grupo" for the shortcut Membros; `null` while the group is loading (never "0 no grupo"). */
export function membersShortcutCount(activeMembers: number | undefined): string | null {
  return activeMembers === undefined ? null : strings.members.count(activeMembers);
}

/** What a screen reader says for the shortcut Membros, with the count only when it is known. */
export function membersShortcutLabel(activeMembers: number | undefined): string {
  const count = membersShortcutCount(activeMembers);
  return count === null ? groupRounds.membersShortcut : groupRounds.membersLabel(count);
}

/** "Você é admin": the role of who looks, as the line under the title of the group screen. */
export function roleLine(role: GroupRole): string {
  return groupRounds.roleLine[role];
}

/** What the group screen shows of the organizer's buttons, from the reads it already has. */
export interface GroupScreenButtons {
  /** The card "Grupo criado. Agora:" with its own invite and "Nova rodada" buttons. */
  readonly firstSteps: boolean;
  /** "+ Nova rodada" at the top. */
  readonly newRoundPill: boolean;
  /** "Convidar para o grupo" below the shortcuts (outside the card). */
  readonly inviteButton: boolean;
  /** The invite button inside the card; off when this build has no invite link base. */
  readonly cardInvite: boolean;
}

/**
 * The buttons of the group screen. Each name has one button (criterion 11): while the card shows, the top
 * "+ Nova rodada" and the "Convidar para o grupo" below the shortcuts give way to the card's own. The
 * invite needs the invite link base of the build, as screen 19 does.
 */
export function groupScreenButtons(
  input: FirstStepsInput & { readonly inviteBaseUrl: string | null },
): GroupScreenButtons {
  const firstSteps = groupFirstSteps(input);
  const organizer = input.role !== undefined && organizes(input.role);
  const canInvite = organizer && input.inviteBaseUrl !== null;
  return {
    firstSteps,
    newRoundPill: organizer && !firstSteps,
    inviteButton: canInvite && !firstSteps,
    cardInvite: canInvite,
  };
}
