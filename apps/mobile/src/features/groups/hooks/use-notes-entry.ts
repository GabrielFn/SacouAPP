import type { GroupRole } from "../../../services/api/sacou-api";
import { canManageLevels } from "../model/member-actions";
import { notesEntry, pendingCount } from "../model/notes-entry";
import {
  useGroup,
  useGroupMembers,
  useGroupSettings,
  useMemberLevels,
} from "../queries/use-group-queries";

/**
 * How many draw notes the group screen announces, or `null` (E6.12, criterion 61). The members and the
 * levels are asked only for who can rate (ADR 0047): Placar and Jogador never read them. Everything is read
 * from the query cache each render, so a note confirmed on 19b or the draw turned on in 18 shows on return.
 */
export function useNotesEntry(groupId: string, role: GroupRole | undefined): number | null {
  const canRate = role !== undefined && canManageLevels(role);
  const group = useGroup(groupId);
  const settings = useGroupSettings(groupId);
  const members = useGroupMembers(groupId, canRate);
  const levels = useMemberLevels(groupId, canRate);
  return notesEntry({
    role,
    drawEnabled: settings.data?.settings.draw.enabled,
    activeMembers: group.data?.activeMembers,
    pending: canRate ? pendingCount(members.data, levels.data) : undefined,
  });
}
