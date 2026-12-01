import { describe, expect, test, vi } from "vitest";

import { g1Input } from "../../draw/model/pre-game.test.fixture";
import { otherCourtView } from "../../draw/model/other-court-view";
import { canStart, startBlocker } from "../../draw/model/pre-game-selectors";
import { startFromDraw, startOrTakeOver } from "../../draw/session/start-from-draw";
import { SESSION_A } from "../persistence/log-envelopes.test.fixture";
import { readOtherRoundCourt } from "../session/other-round-court";
import { readRoundCourt, type RoundCourt } from "../session/round-court";
import { accountRef, ROUND, settled } from "../sync/court-sync.test.fixture";
import {
  createFakeCourtStreamServer,
  type FakeCourtStreamServer,
} from "../sync/fake-court-stream-server.test.fixture";
import { lookUpCourtSummary, opensTakeover } from "./court-summary-lookup";
import { roundCourtStep } from "./round-court-entry";
import {
  createPhone,
  openAndScore,
  scorePoints,
  takeOver,
  type Phone,
} from "./takeover.test.fixture";

/**
 * One phone, two accounts (R104, the flow of the pilot): the admin opens the court and starts the
 * match, signs out, and the scorekeeper signs in on the same phone to take the court.
 */
const SCOREKEEPER = accountRef("scorekeeper");
const POINTS_OF_ADMIN = 2;
/** `MatchStarted` and the points of the admin. */
const EVENTS_OF_ADMIN = POINTS_OF_ADMIN + 1;
const NEXT_ROUND = { groupId: ROUND.groupId, roundId: "round-next" };
const NOW = Date.parse("2026-12-01T12:00:00Z");

interface SharedPhone {
  readonly server: FakeCourtStreamServer;
  readonly phone: Phone;
}

/** The admin marks two points, all sent, and signs out; the scorekeeper signs in. */
async function scorekeeperSignsIn(): Promise<SharedPhone> {
  const server = createFakeCourtStreamServer();
  const phone = await createPhone(1, server);
  await openAndScore(phone, SESSION_A, POINTS_OF_ADMIN);
  phone.account.switchTo(SCOREKEEPER);
  return { server, phone };
}

async function localCourt(phone: Phone): Promise<RoundCourt> {
  const local = await readRoundCourt(phone, ROUND.roundId);
  if (!local.ok || local.value === null) throw new Error("no round court");
  return local.value;
}

function lookUp({ server, phone }: SharedPhone) {
  return lookUpCourtSummary(
    { api: server.api, wait: () => Promise.resolve(), account: () => phone.account.current() },
    ROUND,
  );
}

async function typesOf(phone: Phone, courtSessionId: string): Promise<readonly string[]> {
  return (await phone.load(courtSessionId)).events.map((event) => event.type);
}

describe("two accounts on one phone: the scorekeeper takes the court of the admin (R104)", () => {
  test("1: every entry leads to the 09a, never to a court that only offers to leave", async () => {
    const shared = await scorekeeperSignsIn();
    const local = await localCourt(shared.phone);
    const lookup = await lookUp(shared);

    expect(local).toMatchObject({ ownership: "other-account", openMatch: true });
    expect(lookup.status).toBe("found");
    // The same phone, the same session and the same batch: only the account says it does not write.
    expect(opensTakeover(lookup, local)).toBe(true);
    expect(roundCourtStep(lookup, local)).toEqual({ kind: "take-over" });
    // The 08 of the same round is not held by "Termine a partida aberta antes.", and starts nothing.
    expect(startBlocker(0, local)).toBeNull();
    const start = vi.fn(() => Promise.resolve({ ok: true as const, value: "never" }));
    expect(
      await startOrTakeOver({ check: "read", lookUp: () => Promise.resolve(lookup), local, start }),
    ).toEqual({ ok: true, value: { kind: "take-over" } });
    expect(start).not.toHaveBeenCalled();
  });

  test("2: once taken over the session is the scorekeeper's, and it marks and sends points", async () => {
    const shared = await scorekeeperSignsIn();
    const { server, phone } = shared;

    expect((await takeOver(phone, server)).final).toEqual({
      status: "done",
      courtSessionId: SESSION_A,
    });

    const stored = await phone.load(SESSION_A);
    expect(stored.ownerKey).toBe(SCOREKEEPER.key);
    expect(stored.batch).toBe(2);
    const local = await localCourt(phone);
    expect(local.ownership).toBe("own");
    expect(opensTakeover(await lookUp(shared), local)).toBe(false);
    await scorePoints(await phone.controller(SESSION_A), 1);
    await settled(phone.sync);
    expect(server.stored()).toHaveLength(EVENTS_OF_ADMIN + 1);
    // Nothing of the admin is left open on the phone to hold another round.
    expect(await phone.log.findActiveSession()).toEqual({ ok: true, value: SESSION_A });
  });

  test("3a: back on the admin's account, it takes the court back", async () => {
    const shared = await scorekeeperSignsIn();
    const { server, phone } = shared;
    await takeOver(phone, server);
    phone.account.switchTo(phone.owner);

    const local = await localCourt(phone);
    expect(local.ownership).toBe("other-account");
    expect(roundCourtStep(await lookUp(shared), local)).toEqual({ kind: "take-over" });
    expect((await takeOver(phone, server)).final.status).toBe("done");

    expect((await phone.load(SESSION_A)).ownerKey).toBe(phone.owner.key);
    await scorePoints(await phone.controller(SESSION_A), 1);
    await settled(phone.sync);
    expect(server.stored()).toHaveLength(EVENTS_OF_ADMIN + 1);
  });

  test("3b: back on the admin's account, another round starts after the sheet", async () => {
    const { server, phone } = await scorekeeperSignsIn();
    await takeOver(phone, server);
    phone.account.switchTo(phone.owner);
    const before = await typesOf(phone, SESSION_A);

    const other = await readOtherRoundCourt(phone, NEXT_ROUND.roundId);
    if (!other.ok || other.value === null) throw new Error("no other court");
    const view = otherCourtView(other.value, { kind: "unknown" }, NOW);
    expect(view).toEqual({ kind: "other-account", courtSessionId: SESSION_A });
    expect(canStart(0, null, view)).toBe(true);

    const started = await startFromDraw(phone, NEXT_ROUND, g1Input(), {
      kind: "other-account",
      courtSessionId: SESSION_A,
    });

    expect(started.ok).toBe(true);
    expect(await typesOf(phone, SESSION_A)).toEqual(before);
    expect((await phone.load(started.ok ? started.value : "")).ownerKey).toBe(phone.owner.key);
  });
});

describe("the court of the admin never reached the server (R104)", () => {
  /** The admin opens and marks with no network, then signs out; the scorekeeper signs in. */
  async function unsentCourt(): Promise<SharedPhone> {
    const server = createFakeCourtStreamServer();
    const phone = await createPhone(1, server);
    phone.network.set(false);
    await openAndScore(phone, SESSION_A, POINTS_OF_ADMIN);
    phone.account.switchTo(SCOREKEEPER);
    phone.network.set(true);
    await settled(phone.sync);
    expect(server.stored()).toHaveLength(0);
    return { server, phone };
  }

  test("nothing to take over: the start asks to close it here, and closes only once confirmed", async () => {
    const shared = await unsentCourt();
    const { phone } = shared;
    const local = await localCourt(phone);
    const lookup = await lookUp(shared);
    const before = await typesOf(phone, SESSION_A);
    const closeFirst = { kind: "other-account", courtSessionId: SESSION_A } as const;
    const start = () => startFromDraw(phone, ROUND, g1Input(), closeFirst);
    const deps = { check: "read" as const, lookUp: () => Promise.resolve(lookup), local, start };

    expect(lookup).toEqual({ status: "none" });
    expect(startBlocker(0, local)).toBeNull();
    expect(await startOrTakeOver(deps)).toEqual({ ok: false, error: "other-account-unsent" });
    expect(await phone.log.findActiveSession()).toEqual({ ok: true, value: SESSION_A });

    const opened = await startOrTakeOver({ ...deps, confirmedClose: SESSION_A });

    if (!opened.ok || opened.value.kind !== "court") throw new Error("not started");
    expect(opened.value.courtSessionId).not.toBe(SESSION_A);
    expect((await phone.load(opened.value.courtSessionId)).ownerKey).toBe(SCOREKEEPER.key);
    // The points of the admin are kept, with no end written by another account.
    expect(await typesOf(phone, SESSION_A)).toEqual(before);
    expect((await phone.load(SESSION_A)).ownerKey).toBe(phone.owner.key);
  });

  test("without the confirmation of that session the start still asks", async () => {
    const shared = await unsentCourt();
    const local = await localCourt(shared.phone);
    const start = vi.fn(() => Promise.resolve({ ok: true as const, value: "never" }));
    const lookUpNone = () => Promise.resolve({ status: "none" as const });

    const asked = await startOrTakeOver({
      check: "read",
      lookUp: lookUpNone,
      local,
      confirmedClose: "another-session",
      start,
    });

    expect(asked).toEqual({ ok: false, error: "other-account-unsent" });
    expect(start).not.toHaveBeenCalled();
  });

  test("this account's own court of the round is never asked about", async () => {
    const server = createFakeCourtStreamServer();
    const phone = await createPhone(1, server);
    phone.network.set(false);
    await openAndScore(phone, SESSION_A, POINTS_OF_ADMIN);
    const local = await localCourt(phone);
    const start = vi.fn(() => Promise.resolve({ ok: true as const, value: SESSION_A }));

    expect(local.ownership).toBe("own");
    expect(startBlocker(0, local)).toBe("open-match");
    expect(opensTakeover({ status: "none" }, local)).toBe(false);
    const opened = await startOrTakeOver({
      check: "read",
      lookUp: () => Promise.resolve({ status: "none" as const }),
      local,
      start,
    });
    expect(opened.ok).toBe(true);
    expect(start).toHaveBeenCalledTimes(1);
  });
});
