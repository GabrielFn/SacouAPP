import { err, ok } from "@sacou/volley-rules";
import { describe, expect, test, vi } from "vitest";

import type { CourtSummaryLookup } from "../../court/takeover/court-summary-lookup";
import type { RoundCourt } from "../../court/session/round-court";
import { startErrorText } from "../model/pre-game-texts";
import { startOrTakeOver } from "./start-from-draw";

const STREAM = "c0000000-0000-4000-8000-00000000000a";
const FOUND: CourtSummaryLookup = {
  status: "found",
  summary: {
    courtSessionId: STREAM,
    currentBatch: 1,
    eventCount: 3,
    writer: { memberId: "m", since: "2026-11-18T21:14:00Z" },
    lastEventAt: null,
    scoreboard: null,
  },
};

const LOCAL: RoundCourt = {
  courtSessionId: STREAM,
  startedMatches: 1,
  openMatch: false,
  batch: 1,
  takenOver: false,
  refusedUnseen: false,
  unsentPoints: 0,
};

describe("Começar partida while the summary fails with a network (R103, criterion 9)", () => {
  const failedWith = (reason: "failed" | "no-permission" | "offline" | "no-account") => ({
    lookUp: () => Promise.resolve<CourtSummaryLookup>({ status: "failed", reason }),
    local: null,
  });

  test("no court on this phone: nothing starts, and the sheet says to try again", async () => {
    const start = vi.fn(() => Promise.resolve(ok(STREAM)));
    const opened = await startOrTakeOver({ ...failedWith("failed"), start });
    expect(opened).toEqual({ ok: false, error: "court-unread" });
    expect(start).not.toHaveBeenCalled();
    expect(startErrorText("court-unread")).toContain("Tente de novo");
    expect((await startOrTakeOver({ ...failedWith("no-permission"), start })).ok).toBe(false);
    expect(start).not.toHaveBeenCalled();
  });

  test("the court of this phone starts its next match all the same", async () => {
    const start = vi.fn(() => Promise.resolve(ok(STREAM)));
    const opened = await startOrTakeOver({ ...failedWith("failed"), local: LOCAL, start });
    expect(opened).toEqual({ ok: true, value: { kind: "court", courtSessionId: STREAM } });
  });

  test("no answer at all (offline) and no account go on to the start, as before", async () => {
    const start = vi.fn(() => Promise.resolve(ok(STREAM)));
    expect((await startOrTakeOver({ ...failedWith("offline"), start })).ok).toBe(true);
    expect((await startOrTakeOver({ ...failedWith("no-account"), start })).ok).toBe(true);
    expect(start).toHaveBeenCalledTimes(2);
  });
});

describe("Começar partida with the court of the round on another phone (E4.11, D5)", () => {
  test("a stream this phone does not write: the 09a, and nothing is started", async () => {
    const start = vi.fn(() => Promise.resolve(ok(STREAM)));
    const opened = await startOrTakeOver({
      lookUp: () => Promise.resolve(FOUND),
      local: null,
      start,
    });
    expect(opened).toEqual({ ok: true, value: { kind: "take-over" } });
    expect(start).not.toHaveBeenCalled();
  });

  test("offline or no stream: the match starts as before", async () => {
    const start = () => Promise.resolve(ok(STREAM));
    const offline = { lookUp: () => Promise.resolve(undefined), local: null, start };
    expect(await startOrTakeOver(offline)).toEqual({
      ok: true,
      value: { kind: "court", courtSessionId: STREAM },
    });
    const none = { ...offline, lookUp: () => Promise.resolve({ status: "none" } as const) };
    expect((await startOrTakeOver(none)).ok).toBe(true);
    const failing = { ...offline, start: () => Promise.resolve(err("match-open" as const)) };
    expect(await startOrTakeOver(failing)).toEqual({ ok: false, error: "match-open" });
  });
});
