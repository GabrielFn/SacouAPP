import { describe, expect, test } from "vitest";

import type { CourtSessionSummary, GroupRole } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import type { RoundCourt } from "../session/round-court";
import type { CourtSummaryLookup } from "./court-summary-lookup";
import {
  INITIAL_ROUND_COURT_ENTRY,
  offersRoundCourt,
  readsRoundCourt,
  roundCourtEntryReducer,
  roundCourtStep,
  type RoundCourtPhase,
} from "./round-court-entry";
import { roundCourtEntryTexts } from "./round-court-entry-texts";

const STREAM = "c0000000-0000-4000-8000-00000000000a";
const OTHER = "c0000000-0000-4000-8000-00000000000b";
const NO_MATCH = {
  courtSessionId: STREAM,
  currentBatch: 1,
  eventCount: 4,
  writer: { memberId: "m", since: "2026-12-01T21:14:00Z" },
  lastEventAt: null,
  scoreboard: null,
} satisfies CourtSessionSummary;
const MATCH_OPEN: CourtSessionSummary = {
  ...NO_MATCH,
  scoreboard: { matchId: "x", setNumber: 1, pointsA: 0, pointsB: 0, setsA: 0, setsB: 0 },
};
const FOUND: CourtSummaryLookup = { status: "found", summary: MATCH_OPEN };
const FOUND_NO_MATCH: CourtSummaryLookup = { status: "found", summary: NO_MATCH };
const NONE: CourtSummaryLookup = { status: "none" };
const FAILED: CourtSummaryLookup = { status: "failed", reason: "failed" };
const OFFLINE: CourtSummaryLookup = { status: "failed", reason: "offline" };

function local(overrides: Partial<RoundCourt> = {}): RoundCourt {
  return {
    courtSessionId: STREAM,
    startedMatches: 1,
    openMatch: true,
    batch: 1,
    takenOver: false,
    refusedUnseen: false,
    unsentPoints: 0,
    ownership: "own",
    ...overrides,
  };
}

type OfferCase = [
  string,
  GroupRole,
  RoundCourtPhase,
  CourtSummaryLookup | undefined,
  boolean,
  boolean,
];

describe("offersRoundCourt: who sees Abrir quadra on the round, and when (R103)", () => {
  test.each<OfferCase>([
    ["scorekeeper, stream on the server (criterion 3)", "scorekeeper", "open", FOUND, false, true],
    ["scorekeeper, no stream (404)", "scorekeeper", "open", NONE, false, false],
    ["scorekeeper back to the court of this phone", "scorekeeper", "open", NONE, true, true],
    ["player, stream on the server", "player", "open", FOUND, false, false],
    ["player, even with a court on this phone", "player", "open", FOUND, true, false],
    ["admin, court on this phone, summary not read", "admin", "open", undefined, true, true],
    ["co-admin, stream without a match", "coAdmin", "open", FOUND_NO_MATCH, false, true],
    ["admin, summary failed, no court here", "admin", "open", FAILED, false, false],
    ["round over, match open on the server (criterion 11)", "admin", "ended", FOUND, false, true],
    ["round over, scorekeeper too", "scorekeeper", "ended", FOUND, false, true],
    ["round over, no match open any more", "admin", "ended", FOUND_NO_MATCH, false, false],
    ["round over, only the court of this phone", "admin", "ended", NONE, true, false],
    ["round over, summary not read yet", "coAdmin", "ended", undefined, true, false],
    ["round over, player", "player", "ended", FOUND, false, false],
    ["canceled round", "admin", "canceled", FOUND, true, false],
  ])("%s", (_name, role, phase, lookup, hasLocalCourt, offered) => {
    expect(offersRoundCourt({ role, phase, lookup, hasLocalCourt })).toBe(offered);
  });

  test("the summary is read only for a role the API answers, never on a canceled round", () => {
    expect(readsRoundCourt("scorekeeper", "ended")).toBe(true);
    expect(readsRoundCourt("admin", "open")).toBe(true);
    expect(readsRoundCourt("player", "open")).toBe(false);
    expect(readsRoundCourt("admin", "canceled")).toBe(false);
  });
});

describe("roundCourtStep: what the tap opens (R103, criterion 9)", () => {
  test("a summary that failed with no court here opens nothing and says why", () => {
    expect(roundCourtStep(FAILED, null)).toEqual({ kind: "failed", reason: "failed" });
    expect(roundCourtStep(OFFLINE, null)).toEqual({ kind: "failed", reason: "offline" });
  });

  test("no stream and no court here is said too, never a tap that does nothing", () => {
    expect(roundCourtStep(NONE, null)).toEqual({ kind: "failed", reason: "not-found" });
    expect(roundCourtStep(undefined, null)).toEqual({ kind: "failed", reason: "offline" });
  });

  test("the court of this phone opens as before: no stream, offline, or a summary that failed", () => {
    const court = { kind: "court", courtSessionId: STREAM };
    expect(roundCourtStep(NONE, local())).toEqual(court);
    expect(roundCourtStep(undefined, local())).toEqual(court);
    expect(roundCourtStep(FAILED, local())).toEqual(court);
    expect(roundCourtStep(FOUND, local())).toEqual(court);
  });

  test("screen 09a when this phone does not write the stream", () => {
    expect(roundCourtStep(FOUND, null)).toEqual({ kind: "take-over" });
    expect(roundCourtStep(FOUND, local({ courtSessionId: OTHER }))).toEqual({ kind: "take-over" });
    expect(roundCourtStep(FOUND, local({ batch: 2 }))).toEqual({ kind: "take-over" });
  });
});

describe("the entry between taps", () => {
  const reading = roundCourtEntryReducer(INITIAL_ROUND_COURT_ENTRY, { type: "asked" });

  test("a tap reads, a second one while reading changes nothing", () => {
    expect(reading).toEqual({ status: "reading" });
    expect(roundCourtEntryReducer(reading, { type: "asked" })).toBe(reading);
  });

  test("a failure stays until the next tap; opening clears it", () => {
    const failed = roundCourtEntryReducer(reading, { type: "failed", reason: "failed" });
    expect(failed).toEqual({ status: "failed", reason: "failed" });
    expect(roundCourtEntryReducer(failed, { type: "asked" })).toEqual({ status: "reading" });
    expect(roundCourtEntryReducer(reading, { type: "opened" })).toEqual({ status: "idle" });
  });

  test("the texts: Abrir quadra at rest, the reason and Tentar de novo after a failure", () => {
    const { entry, takeover } = strings.court;
    expect(roundCourtEntryTexts(reading, "Abrir quadra")).toEqual({
      label: "Abrir quadra",
      notice: null,
    });
    expect(roundCourtEntryTexts({ status: "failed", reason: "failed" }, "Abrir quadra")).toEqual({
      label: entry.retry,
      notice: entry.failed,
    });
    expect(roundCourtEntryTexts({ status: "failed", reason: "offline" }, "x").notice).toBe(
      entry.offline,
    );
    expect(roundCourtEntryTexts({ status: "failed", reason: "no-permission" }, "x").notice).toBe(
      takeover.failures["no-permission"],
    );
  });
});
