import type { GroupRole } from "../../../services/api/sacou-api";
import { useGroup, useMyGroups } from "../../groups/queries/use-group-queries";

/** What the group screen shows of the group itself; each field is `undefined` until it is known. */
export interface GroupHeaderModel {
  readonly name: string | undefined;
  readonly role: GroupRole | undefined;
  readonly activeMembers: number | undefined;
}

/**
 * The title, the role and the member count of one group, read from the query cache on each render
 * (frontend.md, rule 1). The list of groups fills the name and the role while the group itself loads; a
 * failed read leaves the fields as they are, so the shortcuts stay touchable (E6.12, criterion 4).
 */
export function useGroupHeader(groupId: string): GroupHeaderModel {
  const group = useGroup(groupId);
  const groups = useMyGroups();
  const listed = groups.data?.find((candidate) => candidate.groupId === groupId);
  return {
    name: group.data?.name ?? listed?.name,
    role: group.data?.role ?? listed?.role,
    activeMembers: group.data?.activeMembers,
  };
}
