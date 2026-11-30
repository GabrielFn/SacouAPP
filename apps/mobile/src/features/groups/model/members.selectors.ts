import type { GroupRole, Member, MemberType } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { initialsOfName } from "../../../ui/initials";
import { organizes, roleLabel } from "./groups-list.selectors";

const { row, joined, months } = strings.members;

/** You first, then Admin, Co-admin, Placar and Jogador, then who joined first (E4.5, D6). */
const ROLE_ORDER: Readonly<Record<GroupRole, number>> = {
  admin: 0,
  coAdmin: 1,
  scorekeeper: 2,
  player: 3,
};

export function sortMembers(members: readonly Member[]): readonly Member[] {
  return [...members].sort(
    (first, second) =>
      Number(second.isMe) - Number(first.isMe) ||
      ROLE_ORDER[first.role] - ROLE_ORDER[second.role] ||
      first.joinedAt.localeCompare(second.joinedAt),
  );
}

/** The invites tab exists only for who may manage invites; for the others it is never asked. */
export function canManageInvites(role: GroupRole): boolean {
  return organizes(role);
}

export function membersHeader(groupName: string, role: GroupRole): string {
  return strings.members.header(groupName, strings.members.roleInHeader[role]);
}

/** "12 out", in the phone's time zone. */
export function shortDay(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  return `${String(date.getDate())} ${months[date.getMonth()] ?? ""}`;
}

export type BadgeLook = GroupRole | "noAccount";

const { positions, guestOrigin } = strings.ratings;

/** The nickname (E3.17), or "Você" / "Membro desde 12 out" for who never saved a profile. */
export function memberName(member: Member): string {
  if (member.nickname !== null) return member.nickname;
  return member.isMe ? row.you : row.since(shortDay(member.joinedAt));
}

/** "JO" for João: the first two letters or digits; `null` (the neutral avatar) without a nickname. */
export function initialsOf(member: Member): string | null {
  return member.nickname === null ? null : initialsOfName(member.nickname);
}

/** "Ponteiro · líbero": the main position first, the others in lower case, as the API orders them. */
export function positionsText(member: Member): readonly string[] {
  if (member.primaryPosition === null) return [];
  const others = member.otherPositions.map((position) =>
    positions[position].toLocaleLowerCase("pt-BR"),
  );
  return [positions[member.primaryPosition], ...others];
}

const DAYS_SHOWING_JOINED = 7;
const DATE_PART_WIDTH = 2;
const MS_PER_DAY = 86_400_000;

function startOfDay(instant: number): number {
  const date = new Date(instant);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** "entrou hoje", "entrou ontem" or "entrou em 23/11" for who joined in the last 7 days; else `null`. */
export function joinedText(joinedAt: string, now: number): string | null {
  const days = Math.round((startOfDay(now) - startOfDay(Date.parse(joinedAt))) / MS_PER_DAY);
  if (days >= DAYS_SHOWING_JOINED) return null;
  if (days <= 0) return joined.today;
  if (days === 1) return joined.yesterday;
  const date = new Date(joinedAt);
  const day = String(date.getDate()).padStart(DATE_PART_WIDTH, "0");
  const month = String(date.getMonth() + 1).padStart(DATE_PART_WIDTH, "0");
  return joined.on(`${day}/${month}`);
}

/**
 * The line under the nickname: "Ponteira · líbero", "Ponteiro · você", "Central · entrou ontem". The type is
 * said by the section the row is in, so it is not repeated here; who has no account says where they came from.
 */
export function memberDetail(member: Member, now: number): string {
  const arrival = member.hasAccount ? joinedText(member.joinedAt, now) : guestOrigin;
  return [
    ...positionsText(member),
    ...(member.isMe ? [row.youSuffix] : []),
    ...(arrival === null ? [] : [arrival]),
  ].join(row.separator);
}

export interface MemberRowModel {
  readonly memberId: string;
  /** The nickname, or "Você" / "Membro desde 12 out" for who never saved a profile. */
  readonly title: string;
  /** `null`: the neutral avatar with the person icon. */
  readonly initials: string | null;
  /** Admin, Co-admin, Placar and "Sem conta" have a badge; Jogador has none (question 282). */
  readonly badge: { readonly label: string; readonly look: BadgeLook } | null;
  /** "Ponteiro · você"; empty when there is nothing to say. */
  readonly detail: string;
  /** A guest without an account has the dashed avatar. */
  readonly dashedAvatar: boolean;
  readonly optionsLabel: string;
}

function badgeOf(member: Member): MemberRowModel["badge"] {
  if (!member.hasAccount) return { label: row.noAccount, look: "noAccount" };
  return member.role === "player" ? null : { label: roleLabel(member.role), look: member.role };
}

export function memberRowModel(member: Member, now: number): MemberRowModel {
  const title = memberName(member);
  return {
    memberId: member.memberId,
    title,
    initials: initialsOf(member),
    badge: badgeOf(member),
    detail: memberDetail(member, now),
    dashedAvatar: !member.hasAccount,
    optionsLabel:
      member.isMe && member.nickname === null
        ? row.yourOptions
        : row.options(member.nickname ?? title.toLowerCase()),
  };
}

/** "Joao agora é mensalista.": said after a change of type went through (criterion 19). */
export function typeNoticeOf(change: {
  readonly target: Member;
  readonly memberType: MemberType;
}): string {
  const type = change.memberType === "regular" ? row.regular : row.dropIn;
  return strings.members.typeChanged(memberName(change.target), type.toLocaleLowerCase("pt-BR"));
}
