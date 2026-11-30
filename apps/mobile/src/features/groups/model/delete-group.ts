import { apiErrorOf } from "../../../services/api/api-error";
import { errorTextOf } from "../../../services/api/api-error-text";
import type { GroupRole } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";

const texts = strings.deleteGroup;

const GROUP_GONE = "groups.group-not-found";
const FORBIDDEN = "groups.forbidden";
const NAME_LOCALE = "pt-BR";

/** "Excluir grupo" in "Ajustes do grupo" (E6.10, criterion 12; E6.12, S9): only the admin sees it, as only the admin may delete. */
export function canDeleteGroup(role: GroupRole): boolean {
  return role === "admin";
}

/** One shape for both sides: NFC, so an accent typed in two parts is the same letter; no spaces at the ends; any case. */
function comparable(text: string): string {
  return text.normalize("NFC").trim().toLocaleLowerCase(NAME_LOCALE);
}

/**
 * Question 260, option 1: the typed name confirms the deletion when it is the group's name without the spaces at the
 * ends and in any case, like the "EXCLUIR" of screen 30b. Accents, emojis and the spaces in the middle must be there.
 */
export function deleteNameMatches(typed: string, groupName: string): boolean {
  const expected = comparable(groupName);
  return expected.length > 0 && comparable(typed) === expected;
}

/** A 404 of the group: it is already gone for this person, so the app does what it does after a 204 (criterion 16). */
export function isGroupGone(error: unknown): boolean {
  const apiError = apiErrorOf(error);
  return apiError?.kind === "problem" && apiError.code === GROUP_GONE;
}

/** The dialog's text for a failed deletion: its own for the 403 (criterion 17), the app's text for the rest. */
export function deleteGroupErrorText(error: unknown): string {
  const apiError = apiErrorOf(error);
  return apiError?.kind === "problem" && apiError.code === FORBIDDEN
    ? texts.forbidden
    : errorTextOf(error);
}
