import { describe, expect, test } from "vitest";

import { g1Input } from "../../draw/model/pre-game.test.fixture";
import { startFromDraw } from "../../draw/session/start-from-draw";
import { closeForeignCourt } from "./close-foreign-court";
import {
  ACCOUNT_A,
  ACCOUNT_B,
  NEW_ROUND,
  OLD_ROUND,
  OLD_SESSION,
  openWithMatch,
  play,
  testCourt,
  type TestCourt,
} from "./open-court.test.fixture";
import { readOtherRoundCourt } from "./other-round-court";

const FOREIGN = { kind: "other-account", courtSessionId: OLD_SESSION } as const;

async function typesOf(court: TestCourt, courtSessionId: string): Promise<readonly string[]> {
  const stored = await court.log.load(courtSessionId);
  return stored.ok ? stored.value.events.map((event) => event.type) : [];
}

/** The owner keys of the sessions the upload still reads on this phone. */
async function ownersToSync(court: TestCourt): Promise<Readonly<Record<string, string | null>>> {
  const device = await court.log.getDeviceId();
  const found = await court.log.findSessionsToSync(device.ok ? device.value : "");
  const sessions = found.ok ? found.value : [];
  return Object.fromEntries(sessions.map((session) => [session.courtSessionId, session.ownerKey]));
}

describe("a match another account left open on this phone (R104)", () => {
  test("confirming closes it with nothing written, keeps its points and starts this one", async () => {
    const court = testCourt(ACCOUNT_B);
    await openWithMatch(court, OLD_ROUND, undefined, ACCOUNT_A);
    await play(court, [{ type: "score-point", team: "a" }]);
    const before = await typesOf(court, OLD_SESSION);

    const started = await startFromDraw(court, NEW_ROUND, g1Input(), FOREIGN);

    expect(started.ok).toBe(true);
    // No `MatchEnded` from an account that does not write it, and no event erased.
    expect(await typesOf(court, OLD_SESSION)).toEqual(before);
    expect(before).not.toContain("MatchEnded");
    expect(await court.log.findOpenSessionOfRound(OLD_ROUND.roundId)).toEqual({
      ok: true,
      value: null,
    });
    const fresh = started.ok ? started.value : "";
    expect(await court.log.findActiveSession()).toEqual({ ok: true, value: fresh });
    expect(await readOtherRoundCourt(court, NEW_ROUND.roundId)).toEqual({ ok: true, value: null });
    // Closed, it is still read by the upload under its own account: the points leave with it.
    const owners = await ownersToSync(court);
    expect(owners[OLD_SESSION]).toBe(ACCOUNT_A);
    expect(owners[fresh]).toBe(ACCOUNT_B);
  });

  test("without the confirmation nothing is closed and nothing starts", async () => {
    const court = testCourt(ACCOUNT_B);
    await openWithMatch(court, OLD_ROUND, undefined, ACCOUNT_A);

    expect(await startFromDraw(court, NEW_ROUND, g1Input())).toEqual({
      ok: false,
      error: "other-round-match-open",
    });
    expect(await court.log.findActiveSession()).toEqual({ ok: true, value: OLD_SESSION });
  });

  test("a session without an owner closes the same way", async () => {
    const court = testCourt(ACCOUNT_B);
    await openWithMatch(court, OLD_ROUND, undefined, null);
    const before = await typesOf(court, OLD_SESSION);

    const started = await startFromDraw(court, NEW_ROUND, g1Input(), FOREIGN);

    expect(started.ok).toBe(true);
    expect(await typesOf(court, OLD_SESSION)).toEqual(before);
  });

  test("a session of the account signed in is never just closed", async () => {
    const court = testCourt(ACCOUNT_A);
    await openWithMatch(court, OLD_ROUND);

    expect(await closeForeignCourt(court, OLD_SESSION)).toEqual({ ok: false, error: "own" });
    expect(await startFromDraw(court, NEW_ROUND, g1Input(), FOREIGN)).toEqual({
      ok: false,
      error: "close-other-failed",
    });
    expect(await court.log.findActiveSession()).toEqual({ ok: true, value: OLD_SESSION });
  });

  test("with nobody signed in nothing is closed", async () => {
    const court = testCourt(null);
    await openWithMatch(court, OLD_ROUND);

    expect(await closeForeignCourt(court, OLD_SESSION)).toEqual({
      ok: false,
      error: "no-account",
    });
    expect(await startFromDraw(court, NEW_ROUND, g1Input(), FOREIGN)).toEqual({
      ok: false,
      error: "no-account",
    });
    expect(await court.log.findActiveSession()).toEqual({ ok: true, value: OLD_SESSION });
  });

  test("with nobody signed in a session without an owner is not closed either", async () => {
    const court = testCourt(null);
    await openWithMatch(court, OLD_ROUND, undefined, null);

    expect(await closeForeignCourt(court, OLD_SESSION)).toEqual({
      ok: false,
      error: "no-account",
    });
    expect(await court.log.findActiveSession()).toEqual({ ok: true, value: OLD_SESSION });
  });

  test("a start that closed it and then failed works on the next tap", async () => {
    const court = testCourt(ACCOUNT_B);
    await openWithMatch(court, OLD_ROUND, undefined, ACCOUNT_A);
    const before = await typesOf(court, OLD_SESSION);

    expect(await closeForeignCourt(court, OLD_SESSION)).toEqual({ ok: true, value: undefined });
    // The 08 may still hold the confirmation until it reads the log again: closing twice is the same.
    const again = await startFromDraw(court, NEW_ROUND, g1Input(), FOREIGN);

    expect(again.ok).toBe(true);
    expect(await typesOf(court, OLD_SESSION)).toEqual(before);
  });

  test("a session that cannot be read stays open", async () => {
    const court = testCourt(ACCOUNT_B);
    await openWithMatch(court, OLD_ROUND, undefined, ACCOUNT_A);
    const broken: TestCourt = {
      ...court,
      log: {
        ...court.log,
        load: () =>
          Promise.resolve({ ok: false as const, error: { code: "corrupted-log" as const } }),
      },
    };

    expect(await closeForeignCourt(broken, OLD_SESSION)).toEqual({ ok: false, error: "failed" });
    expect(await court.log.findActiveSession()).toEqual({ ok: true, value: OLD_SESSION });
  });
});
