import type { Member } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { sortMembers } from "./members.selectors";

const { sections } = strings.members;

export type MembersSectionKey = "regular" | "dropIn" | "all" | "noAccount";

export interface MembersSection {
  readonly key: MembersSectionKey;
  /** "Mensalistas (9)"; `null` in the state "Só você", where the one row has no title (sketch 15a). */
  readonly title: string | null;
  readonly members: readonly Member[];
  /** Said under the section when it has nobody, which only happens for who organizes; else `null`. */
  readonly emptyHint: string | null;
}

export interface MembersSectionsInput {
  readonly members: readonly Member[];
  /** `regulars.enabled` of the group; read as `true` while it loads, the default of a new group. */
  readonly regularsEnabled: boolean;
  /** Admin and Co-admin: the only ones who see an empty "Mensalistas" and its hint. */
  readonly organizes: boolean;
}

function sectionOf(
  key: MembersSectionKey,
  members: readonly Member[],
  title: (total: number) => string,
  emptyHint: string | null = null,
): MembersSection {
  return { key, title: title(members.length), members: sortMembers(members), emptyHint };
}

/**
 * Everybody in one list, by type (E6.12, criterion 14). With the regulars on: "Mensalistas", "Avulsos"
 * (people with an account) and "Sem conta no app"; off: "No grupo" and "Sem conta no app". An empty
 * section is not drawn, except "Mensalistas (0)" for who organizes, which says how to fill it (criterion 15).
 */
export function membersSections({
  members,
  regularsEnabled,
  organizes,
}: MembersSectionsInput): readonly MembersSection[] {
  const withAccount = members.filter((member) => member.hasAccount);
  const noAccount = members.filter((member) => !member.hasAccount);
  const typed = (type: Member["memberType"]) =>
    withAccount.filter((member) => member.memberType === type);
  const byType = regularsEnabled
    ? [
        sectionOf("regular", typed("regular"), sections.regular, sections.noRegular),
        sectionOf("dropIn", typed("dropIn"), sections.dropIn),
      ]
    : [sectionOf("all", withAccount, sections.all)];
  const alone = isOnlyYou(members);
  const all = [...byType, sectionOf("noAccount", noAccount, sections.noAccount)];
  return all
    .map((candidate) => (alone ? { ...candidate, title: null } : candidate))
    .filter(
      (candidate) => candidate.members.length > 0 || (candidate.key === "regular" && organizes),
    );
}

/** Only the person who looks is in the group, and nobody without an account: the state "Só você". */
export function isOnlyYou(members: readonly Member[]): boolean {
  return members.length === 1 && members.every((member) => member.isMe);
}
