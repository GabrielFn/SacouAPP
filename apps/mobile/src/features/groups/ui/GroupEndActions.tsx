import type { GroupRole } from "../../../services/api/sacou-api";
import { DeleteGroupSection } from "./DeleteGroupSection";
import { GroupReportSection } from "./ReportGroupRow";

export interface GroupEndActionsProps {
  readonly groupId: string;
  /** `undefined` while the group loads: nothing is drawn before the name and the role are known. */
  readonly groupName: string | undefined;
  readonly role: GroupRole | undefined;
  /** After the deletion, or the 404 of a group already gone. */
  readonly onDeleted: () => void;
}

/**
 * The end of "Ajustes do grupo" (E6.12, S9, question 276): "Excluir grupo" for the admin (E6.10) and then
 * "Denunciar grupo" (E6.6), the same flows that used to close screen 18. Each keeps its own rule of who sees it.
 */
export function GroupEndActions({ groupId, groupName, role, onDeleted }: GroupEndActionsProps) {
  if (groupName === undefined || role === undefined) return null;
  return (
    <>
      <DeleteGroupSection
        groupId={groupId}
        groupName={groupName}
        role={role}
        onDeleted={onDeleted}
      />
      <GroupReportSection groupId={groupId} />
    </>
  );
}
