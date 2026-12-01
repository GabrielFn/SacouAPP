import { Button } from "../../../ui/Button";
import { ErrorStrip } from "../../../ui/ErrorStrip";
import type { RoundCourtEntry } from "../hooks/use-round-court-entry";

export interface RoundCourtEntryProps {
  readonly entry: RoundCourtEntry;
}

/**
 * "Abrir quadra" of a round (screens 06 and 26), or "Tentar de novo" after a tap that opened nothing.
 * Busy while the summary is read after a tap.
 */
export function RoundCourtButton({ entry }: RoundCourtEntryProps) {
  return entry.available ? (
    <Button label={entry.label} busy={entry.busy} onPress={entry.open} />
  ) : null;
}

/** Why the last tap on "Abrir quadra" opened nothing (R103, S4); nothing otherwise. */
export function RoundCourtNotice({ entry }: RoundCourtEntryProps) {
  return entry.notice === null ? null : <ErrorStrip text={entry.notice} />;
}
