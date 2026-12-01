import type { TourRecord } from "../model/tour-steps";

/**
 * Where the tour remembers what the person already saw. `null` means there is no record yet; a rejection
 * means the read failed, and the tour then counts as closed (better no balloon than a repeated one).
 */
export interface TourMemory {
  load(): Promise<TourRecord | null>;
  save(record: TourRecord): Promise<void>;
}
