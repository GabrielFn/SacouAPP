import { describe, expect, test, vi } from "vitest";

import { createFakeAppForeground } from "../../../adapters/fake-app-foreground";
import { createFakeClock } from "../../../adapters/fake-clock";
import { createFakeScheduler } from "../../../adapters/fake-scheduler";
import { apiErr } from "../../../services/api/api-result";
import { strings } from "../../../strings/pt-BR";
import { SESSION_A } from "../persistence/log-envelopes.test.fixture";
import { accountRef, createSyncHarness, settled } from "./court-sync.test.fixture";
import { detectTakeover, watchWriter, WRITER_CHECK_INTERVAL_MS } from "./detect-takeover";

const SENT = 3;
const BACKGROUND_TURNS = 4;
/** Lets the turn that read nothing schedule the next wait. */
const settledTurn = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
};
const SECOND_READ = 2;
/** The batch the server gives the phone that takes the court back from batch 2. */
const TAKEN_BACK_BATCH = 3;

async function sentAndTakenOver() {
  const harness = await createSyncHarness();
  await harness.write(SENT);
  await settled(harness.sync());
  harness.server.giveToAnotherWriter();
  const changed = vi.fn();
  harness.sync().onSessionChanged(changed);
  return { harness, changed };
}

describe("the phone that marks finds out it was taken over (R103, S3, criterion 7)", () => {
  test("before: with nothing to send, the upload never hears of the other phone (H2)", async () => {
    const { harness, changed } = await sentAndTakenOver();
    const requests = harness.server.requests().length;
    harness.foreground.bringToFront();
    await settled(harness.sync());
    const loaded = await harness.log.load(SESSION_A);
    expect(loaded.ok && loaded.value.takenOverBatch).toBeNull();
    expect(harness.server.requests()).toHaveLength(requests);
    expect(changed).not.toHaveBeenCalled();
  });

  test("the check marks the take-over with nothing refused, and tells the court", async () => {
    const { harness, changed } = await sentAndTakenOver();
    await harness.sync().checkWriter(SESSION_A);
    const loaded = await harness.log.load(SESSION_A);
    expect(loaded.ok && loaded.value).toMatchObject({ takenOverBatch: 2, ackedSequence: SENT });
    expect(loaded.ok && loaded.value.events).toHaveLength(SENT);
    expect(loaded.ok && loaded.value.refused).toEqual([]);
    expect(changed).toHaveBeenCalledWith(SESSION_A);
    expect(await harness.write(1).catch((error: unknown) => error)).toEqual(
      new Error("taken-over"),
    );
  });

  test("this phone still writes the stream: nothing changes", async () => {
    const harness = await createSyncHarness();
    await harness.write(SENT);
    await settled(harness.sync());
    const changed = vi.fn();
    harness.sync().onSessionChanged(changed);
    await harness.sync().checkWriter(SESSION_A);
    const loaded = await harness.log.load(SESSION_A);
    expect(loaded.ok && loaded.value.takenOverBatch).toBeNull();
    expect(changed).not.toHaveBeenCalled();
  });

  test("with points not sent the summary is not even read: their upload says it, with the 09c", async () => {
    const { harness } = await sentAndTakenOver();
    harness.network.set(false);
    await harness.write(2);
    await settled(harness.sync());
    const getCourtSession = vi.fn(harness.server.api.getCourtSession);
    const marked = await detectTakeover(
      { log: harness.log, api: { getCourtSession } },
      { courtSessionId: SESSION_A, account: harness.owner, deviceId: harness.deviceId },
    );
    expect(marked).toBe(false);
    expect(getCourtSession).not.toHaveBeenCalled();
    const loaded = await harness.log.load(SESSION_A);
    expect(loaded.ok && loaded.value.takenOverBatch).toBeNull();
  });

  test("a point marked while the summary is read stays for its upload, never lost here", async () => {
    const { harness } = await sentAndTakenOver();
    harness.network.set(false);
    const api = {
      getCourtSession: vi.fn(async () => {
        await harness.write(1);
        return harness.server.api.getCourtSession("g", "r", harness.owner.session);
      }),
    };
    const marked = await detectTakeover(
      { log: harness.log, api },
      { courtSessionId: SESSION_A, account: harness.owner, deviceId: harness.deviceId },
    );
    expect(marked).toBe(false);
    harness.network.set(true);
    await settled(harness.sync());
    const loaded = await harness.log.load(SESSION_A);
    expect(loaded.ok && loaded.value.refused).toHaveLength(1);
  });

  test("the batch of this phone changed while the summary was read: nothing is marked", async () => {
    const { harness } = await sentAndTakenOver();
    const reads = { count: 0 };
    const log: typeof harness.log = {
      ...harness.log,
      // The second read finds the batch the server gave: this phone took the court back meanwhile.
      load: async (courtSessionId) => {
        const loaded = await harness.log.load(courtSessionId);
        reads.count += 1;
        if (!loaded.ok || reads.count < SECOND_READ) return loaded;
        return { ...loaded, value: { ...loaded.value, batch: TAKEN_BACK_BATCH } };
      },
    };
    const marked = await detectTakeover(
      { log, api: harness.server.api },
      { courtSessionId: SESSION_A, account: harness.owner, deviceId: harness.deviceId },
    );
    expect(marked).toBe(false);
    expect(reads.count).toBe(SECOND_READ);
    const loaded = await harness.log.load(SESSION_A);
    expect(loaded.ok && loaded.value.takenOverBatch).toBeNull();
  });

  test("another account signed in, or a summary that fails: nothing changes", async () => {
    const { harness, changed } = await sentAndTakenOver();
    const check = { courtSessionId: SESSION_A, account: harness.owner, deviceId: harness.deviceId };
    const failing = {
      getCourtSession: () => Promise.resolve(apiErr({ kind: "offline" as const })),
    };
    expect(await detectTakeover({ log: harness.log, api: failing }, check)).toBe(false);
    const other = { ...check, account: accountRef("other") };
    expect(await detectTakeover({ log: harness.log, api: harness.server.api }, other)).toBe(false);
    harness.account.switchTo(null);
    await harness.sync().checkWriter(SESSION_A);
    const loaded = await harness.log.load(SESSION_A);
    expect(loaded.ok && loaded.value.takenOverBatch).toBeNull();
    expect(changed).not.toHaveBeenCalled();
  });
});

const IN_FRONT = { intervalMs: WRITER_CHECK_INTERVAL_MS, inFront: () => true };

describe("watchWriter: one check every 15 s while the court is in front", () => {
  test("with the app in the background nothing is read; back in front, the next turn reads", async () => {
    const scheduler = createFakeScheduler(createFakeClock());
    const foreground = createFakeAppForeground();
    const check = vi.fn(() => Promise.resolve());
    const stop = watchWriter({
      scheduler,
      intervalMs: WRITER_CHECK_INTERVAL_MS,
      inFront: () => foreground.isInFront(),
      check,
    });
    foreground.sendToBack();
    for (let turn = 0; turn < BACKGROUND_TURNS; turn += 1) {
      scheduler.advance(WRITER_CHECK_INTERVAL_MS);
      await settledTurn();
    }
    expect(check).not.toHaveBeenCalled();
    // The watch still waits: it did not die in the background.
    expect(scheduler.pendingDelays()).toEqual([WRITER_CHECK_INTERVAL_MS]);
    foreground.bringToFront();
    scheduler.advance(WRITER_CHECK_INTERVAL_MS);
    expect(check).toHaveBeenCalledTimes(1);
    stop();
  });

  test("4 checks a minute, one at a time, none after it stops", async () => {
    const scheduler = createFakeScheduler(createFakeClock());
    const release = { value: (): void => undefined };
    const check = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release.value = resolve;
        }),
    );
    const stop = watchWriter({ ...IN_FRONT, scheduler, check });
    expect(WRITER_CHECK_INTERVAL_MS).toBe(15_000);
    scheduler.advance(WRITER_CHECK_INTERVAL_MS - 1);
    expect(check).not.toHaveBeenCalled();
    scheduler.advance(1);
    expect(check).toHaveBeenCalledTimes(1);
    // The first check has not answered: no second one beside it.
    scheduler.advance(WRITER_CHECK_INTERVAL_MS);
    expect(check).toHaveBeenCalledTimes(1);
    release.value();
    await vi.waitFor(() => {
      scheduler.advance(WRITER_CHECK_INTERVAL_MS);
      expect(check).toHaveBeenCalledTimes(2);
    });
    stop();
    release.value();
    await Promise.resolve();
    scheduler.advance(WRITER_CHECK_INTERVAL_MS * 2);
    expect(check).toHaveBeenCalledTimes(2);
  });

  test("a check that rejects does not stop the watch", async () => {
    const scheduler = createFakeScheduler(createFakeClock());
    const check = vi.fn(() => Promise.reject(new Error("read failed")));
    const stop = watchWriter({ ...IN_FRONT, scheduler, check });
    scheduler.advance(WRITER_CHECK_INTERVAL_MS);
    await vi.waitFor(() => {
      scheduler.advance(WRITER_CHECK_INTERVAL_MS);
      expect(check.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
    stop();
  });
});

describe("the 09c says nothing of the network (R103, criterion 8)", () => {
  test("the phone was online when its point was refused: no 'sem internet' in the text", () => {
    const { refused } = strings.court;
    expect(refused.bodyUnnamed).not.toContain("sem internet");
    expect(refused.bodyNamed("Ana", "21h14")).not.toContain("sem internet");
    expect(refused.bodyNamed("Ana", "21h14")).toContain("Ana assumiu o placar às 21h14");
  });
});
