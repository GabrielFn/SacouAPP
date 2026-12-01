import { strings } from "../../../strings/pt-BR";
import type { RoundCourtEntryState } from "./round-court-entry";
import type { TakeoverFailure } from "./takeover.reducer";

const { entry, takeover } = strings.court;

/** The failures the entry says in its own words; the others already read well from screen 09a. */
const ENTRY_NOTICES: Partial<Record<TakeoverFailure, string>> = {
  offline: entry.offline,
  failed: entry.failed,
  "import-invalid": entry.failed,
};

export interface RoundCourtEntryTexts {
  /** "Abrir quadra", or "Tentar de novo" after a tap that opened nothing. */
  readonly label: string;
  /** Why the last tap opened nothing, or `null`. */
  readonly notice: string | null;
}

export function roundCourtEntryTexts(
  state: RoundCourtEntryState,
  openLabel: string,
): RoundCourtEntryTexts {
  if (state.status !== "failed") return { label: openLabel, notice: null };
  return {
    label: entry.retry,
    notice: ENTRY_NOTICES[state.reason] ?? takeover.failures[state.reason],
  };
}
