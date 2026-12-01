import type { TourMemory } from "../features/tour/ports/tour-memory";
import {
  isTourStepId,
  TOUR_RECORD_VERSION,
  type TourRecord,
} from "../features/tour/model/tour-steps";
import type { KeyValueStore } from "../services/query/key-value-store";

/** Its own row in `sacou-cache.db`, beside the persisted cache: a flag of the phone, no personal data. */
export const TOUR_KEY = "admin-tour";

/** A record that cannot be read, or from another version, closes the tour: no balloon beats a repeated one. */
const CLOSED: TourRecord = { v: TOUR_RECORD_VERSION, done: [], skipped: true };

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function parseRecord(raw: string): TourRecord {
  const parsed = parseJson(raw);
  if (!isObject(parsed) || parsed.v !== TOUR_RECORD_VERSION) return CLOSED;
  const stored: readonly unknown[] = Array.isArray(parsed.done) ? parsed.done : [];
  return {
    v: TOUR_RECORD_VERSION,
    done: stored.filter(isTourStepId),
    skipped: parsed.skipped === true,
  };
}

/**
 * The record of the tour over a `KeyValueStore`: the real one is the row in `sacou-cache.db`, the one of
 * the tests a map in memory. A read that fails rejects, and the tour reads that as closed.
 */
export function createStoredTourMemory(store: KeyValueStore): TourMemory {
  return {
    async load() {
      const raw = await store.getItem(TOUR_KEY);
      return raw === null ? null : parseRecord(raw);
    },
    save: (record) => store.setItem(TOUR_KEY, JSON.stringify(record)),
  };
}
