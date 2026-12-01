import { describe, expect, test } from "vitest";

import { createFakeCourtSync } from "../../../adapters/fake-court-sync";
import { g1Input } from "../../draw/model/pre-game.test.fixture";
import { startFromDraw } from "../../draw/session/start-from-draw";
import {
  ACCOUNT_A,
  ACCOUNT_B,
  NEW_ROUND,
  OLD_ROUND,
  OLD_SESSION,
  openWithMatch,
  testCourt,
} from "./open-court.test.fixture";

const FOREIGN = { kind: "other-account", courtSessionId: OLD_SESSION } as const;

describe("the account changes between the sheet and its confirmation (R104)", () => {
  test("the owner signs back in before confirming: nothing is closed, the match stays open", async () => {
    const court = testCourt(ACCOUNT_B);
    await openWithMatch(court, OLD_ROUND, undefined, ACCOUNT_A);
    // The sheet was asked while B was signed in; A signs in before the tap.
    const switched = { ...court, sync: createFakeCourtSync(ACCOUNT_A) };

    expect(await startFromDraw(switched, NEW_ROUND, g1Input(), FOREIGN)).toEqual({
      ok: false,
      error: "close-other-failed",
    });
    expect(await court.log.findActiveSession()).toEqual({ ok: true, value: OLD_SESSION });
  });

  test("the account signs out before confirming: nothing is closed", async () => {
    const court = testCourt(ACCOUNT_B);
    await openWithMatch(court, OLD_ROUND, undefined, ACCOUNT_A);
    const signedOut = { ...court, sync: createFakeCourtSync(null) };

    expect(await startFromDraw(signedOut, NEW_ROUND, g1Input(), FOREIGN)).toEqual({
      ok: false,
      error: "no-account",
    });
    expect(await court.log.findActiveSession()).toEqual({ ok: true, value: OLD_SESSION });
  });

  test("a third account signs in before confirming: it is still another account's, closed", async () => {
    const court = testCourt(ACCOUNT_B);
    await openWithMatch(court, OLD_ROUND, undefined, ACCOUNT_A);
    const third = { ...court, sync: createFakeCourtSync("key-c") };

    expect((await startFromDraw(third, NEW_ROUND, g1Input(), FOREIGN)).ok).toBe(true);
    expect(await court.log.findOpenSessionOfRound(OLD_ROUND.roundId)).toEqual({
      ok: true,
      value: null,
    });
  });
});
