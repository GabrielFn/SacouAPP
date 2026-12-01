import { describe, expect, test, vi } from "vitest";

import type { RoundCourt } from "../session/round-court";
import type { CourtSummaryLookup } from "./court-summary-lookup";
import {
  INITIAL_ROUND_COURT_ENTRY,
  roundCourtEntryReducer,
  type RoundCourtEntryAction,
  type RoundCourtEntryState,
} from "./round-court-entry";
import { tapRoundCourt, type RoundCourtDestination } from "./round-court-tap";

const STREAM = "c0000000-0000-4000-8000-00000000000a";
const FOUND: CourtSummaryLookup = {
  status: "found",
  summary: {
    courtSessionId: STREAM,
    currentBatch: 2,
    eventCount: 5,
    writer: { memberId: "m", since: "2026-11-18T21:14:00Z" },
    lastEventAt: null,
    scoreboard: null,
  },
};
const LOCAL: RoundCourt = {
  courtSessionId: STREAM,
  startedMatches: 1,
  openMatch: true,
  batch: 2,
  takenOver: false,
  refusedUnseen: false,
  unsentPoints: 0,
  ownership: "own",
};

/** A summary that answers only when the test says so, as a slow network does. */
function slowSummary() {
  const answers: ((lookup: CourtSummaryLookup | undefined) => void)[] = [];
  const read = vi.fn(
    () =>
      new Promise<CourtSummaryLookup | undefined>((resolve) => {
        answers.push(resolve);
      }),
  );
  return { read, answer: (lookup: CourtSummaryLookup | undefined) => answers.shift()?.(lookup) };
}

function entry(local: RoundCourt | null = null) {
  let state: RoundCourtEntryState = INITIAL_ROUND_COURT_ENTRY;
  const went: RoundCourtDestination[] = [];
  return {
    inFlight: { current: false },
    local,
    dispatch: (action: RoundCourtEntryAction) => {
      state = roundCourtEntryReducer(state, action);
    },
    go: (destination: RoundCourtDestination) => {
      went.push(destination);
    },
    state: () => state,
    went,
  };
}

describe("a tap on Abrir quadra (R103, S4)", () => {
  test("the entry is reading while the summary is read: the button shows it is busy", async () => {
    const summary = slowSummary();
    const tapped = entry();
    const tap = tapRoundCourt({ ...tapped, read: summary.read });
    expect(tapped.state()).toEqual({ status: "reading" });
    summary.answer(FOUND);
    await tap;
    expect(tapped.state()).toEqual({ status: "idle" });
    expect(tapped.went).toEqual([{ kind: "take-over" }]);
  });

  test("a second tap before the redraw starts no second read and opens nothing twice", async () => {
    const summary = slowSummary();
    const tapped = entry();
    const first = tapRoundCourt({ ...tapped, read: summary.read });
    const second = tapRoundCourt({ ...tapped, read: summary.read });
    await second;
    expect(summary.read).toHaveBeenCalledTimes(1);
    summary.answer(FOUND);
    await first;
    expect(tapped.went).toHaveLength(1);
  });

  test("after an answer the tap works again, also after a failure or a read that threw", async () => {
    const tapped = entry();
    await tapRoundCourt({ ...tapped, read: () => Promise.resolve(undefined) });
    expect(tapped.state()).toEqual({ status: "failed", reason: "offline" });
    expect(tapped.inFlight.current).toBe(false);
    await tapRoundCourt({ ...tapped, read: () => Promise.reject(new Error("read")) });
    expect(tapped.state()).toEqual({ status: "failed", reason: "failed" });
    expect(tapped.inFlight.current).toBe(false);
    await tapRoundCourt({ ...tapped, read: () => Promise.resolve(FOUND) });
    expect(tapped.went).toEqual([{ kind: "take-over" }]);
  });

  test("the court of this phone opens when the summary names it", async () => {
    const tapped = entry(LOCAL);
    await tapRoundCourt({ ...tapped, read: () => Promise.resolve(FOUND) });
    expect(tapped.went).toEqual([{ kind: "court", courtSessionId: STREAM }]);
  });
});
