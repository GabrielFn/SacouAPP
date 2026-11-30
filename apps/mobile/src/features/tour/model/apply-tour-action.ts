import type { TourMemory } from "../ports/tour-memory";
import { toRecord, tourReducer, type TourAction, type TourState } from "./tour.reducer";
import type { TourRecord } from "./tour-steps";

export function sameRecord(a: TourRecord, b: TourRecord): boolean {
  return a.skipped === b.skipped && a.done.length === b.done.length;
}

/**
 * Runs one action through the pure reducer and, when what the phone remembers changed, writes it. The
 * write is a side effect and lives here, outside the reducer (frontend.md, rule 4). A write that fails is
 * dropped: the state in memory stays ahead for this opening (E6.13, criterion 6).
 */
export function applyTourAction(
  memory: TourMemory,
  before: TourState,
  action: TourAction,
): TourState {
  const after = tourReducer(before, action);
  const previous = toRecord(before);
  const record = toRecord(after);
  if (previous !== null && record !== null && !sameRecord(previous, record)) {
    memory.save(record).catch(() => undefined);
  }
  return after;
}
