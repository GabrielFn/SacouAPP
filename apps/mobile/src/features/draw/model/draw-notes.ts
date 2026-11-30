/**
 * The strip of the draw notes above the meter of screen 07 (E6.12, criteria 67 and 69): how many of the
 * confirmed have no checked note, or, back from 19b with all of them checked, the call to draw again.
 */
export type DrawNotesStrip =
  | { readonly kind: "pending"; readonly pending: number; readonly confirmed: number }
  | { readonly kind: "reviewed" }
  | null;

export interface DrawNotesInput {
  /** Admin or co-admin: Placar and Jogador never read the notes (ADR 0047). */
  readonly canRate: boolean;
  /** The teams on screen came from the draw (not "Montar times" with the draw off). */
  readonly drawn: boolean;
  /** K: the pending notes among the confirmed of the round; `undefined` while the notes load or failed. */
  readonly pending: number | undefined;
  /** N: the confirmed of the round, the list the draw request sends. */
  readonly confirmed: number;
  /** The teams on screen were drawn while K > 0 (the only thing the reducer keeps). */
  readonly drawnWithPendingNotes: boolean;
}

/**
 * K always comes from the cache of the notes, which the level mutations invalidate (frontend.md, rule 1):
 * so coming back from 19b recounts it. The teams never change by themselves: "Notas conferidas" only asks
 * for "Sortear de novo", and the next draw clears the mark.
 */
export function drawNotesStrip(input: DrawNotesInput): DrawNotesStrip {
  if (!input.canRate || !input.drawn || input.pending === undefined) return null;
  if (input.pending > 0) {
    return { kind: "pending", pending: input.pending, confirmed: input.confirmed };
  }
  return input.drawnWithPendingNotes ? { kind: "reviewed" } : null;
}

/** The teams on screen show with notes to check and the reducer has not marked it yet. */
export function shouldMarkPendingNotes(
  strip: DrawNotesStrip,
  drawnWithPendingNotes: boolean,
): boolean {
  return strip?.kind === "pending" && !drawnWithPendingNotes;
}
