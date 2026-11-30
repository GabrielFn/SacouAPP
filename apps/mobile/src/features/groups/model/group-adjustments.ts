import type { GroupRole } from "../../../services/api/sacou-api";
import { normalizeText } from "./create-group.selectors";
import { organizes } from "./groups-list.selectors";

/** One line of "Ajustes do grupo", in the order the section draws them (E6.12, criterion 21). */
export type AdjustmentRow = "rules" | "name" | "leave";

/**
 * "Como jogamos" and "Sair do grupo" for every role; "Nome do grupo" only for who may rename the group
 * (`RenameGroup`: Admin and Co-admin). No line while the role is still unknown.
 */
export function adjustmentRows(role: GroupRole | undefined): readonly AdjustmentRow[] {
  if (role === undefined) return [];
  return organizes(role) ? ["rules", "name", "leave"] : ["rules", "leave"];
}

/**
 * "Salvar" is on only for a name that changes something: never blank, never the name of today. The length
 * is the server's to judge, so its text (`groups.name-invalid`) is the one shown (criterion 22).
 */
export function canSaveName(draft: string, current: string | undefined): boolean {
  const next = normalizeText(draft);
  return next !== "" && next !== normalizeText(current ?? "");
}
