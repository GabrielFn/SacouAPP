import type { SacouApi } from "../../../services/api/sacou-api";
import type { CourtAccountRef } from "../ports/court-account";
import type { CourtEventLog } from "../ports/court-event-log";
import type { Scheduler } from "../../../services/scheduler/scheduler";
import { pendingEvents } from "./pending-events";

/** How often the court in front asks the server who writes it (R103, Q3): 4 reads a minute. */
export const WRITER_CHECK_INTERVAL_MS = 15_000;

export interface DetectTakeoverDeps {
  readonly log: CourtEventLog;
  readonly api: Pick<SacouApi, "getCourtSession">;
}

export interface WriterCheck {
  readonly courtSessionId: string;
  /** The account signed in now: only its own sessions are asked about (D8). */
  readonly account: CourtAccountRef;
  readonly deviceId: string;
}

interface IdleWriter {
  readonly batch: number;
  readonly ackedSequence: number;
}

/**
 * The session as this phone writes it with nothing left to send, or `null`: another account's, already
 * taken over, or with events pending (their upload gets the 409 that says the same, with the points).
 */
async function idleWriterOf(
  log: CourtEventLog,
  { courtSessionId, account, deviceId }: WriterCheck,
): Promise<IdleWriter | null> {
  const stored = await log.load(courtSessionId);
  if (!stored.ok) return null;
  const { events, batch, ackedSequence, ownerKey, takenOverBatch } = stored.value;
  if (ownerKey !== account.key || takenOverBatch !== null) return null;
  const pending = pendingEvents(events, { deviceId, batch, ackedSequence });
  return pending.length === 0 ? { batch, ackedSequence } : null;
}

/**
 * The phone that marks finds out by itself that another one took the court over (R103, S3): the upload
 * only hears it on the next point (ADR 0067, D3), and until then the court took taps for a score nobody
 * else saw. With nothing pending, the summary is read once; a batch above the one this phone writes
 * marks the take-over as the 409 would, with nothing refused. The file is read again after the answer:
 * a point marked meanwhile is pending, so its upload settles it (and shows it on the 09c), and a batch
 * that is no longer the one compared (this phone took the court back meanwhile) marks nothing.
 * Resolves `true` when it marked the session.
 */
export async function detectTakeover(
  deps: DetectTakeoverDeps,
  check: WriterCheck,
): Promise<boolean> {
  const { log, api } = deps;
  const { courtSessionId, account, deviceId } = check;
  const origin = await log.findOrigin(courtSessionId);
  if (!origin.ok || origin.value === null) return false;
  const before = await idleWriterOf(log, check);
  if (before === null) return false;
  const { groupId, roundId } = origin.value;
  const summary = await api.getCourtSession(groupId, roundId, account.session);
  if (!summary.ok || summary.value.courtSessionId !== courtSessionId) return false;
  const { currentBatch } = summary.value;
  if (currentBatch <= before.batch) return false;
  const now = await idleWriterOf(log, check);
  if (now === null || now.batch !== before.batch) return false;
  const marked = await log.markTakenOver(courtSessionId, deviceId, {
    currentBatch,
    lastStoredSequence: now.ackedSequence,
  });
  return marked.ok;
}

export interface WriterWatch {
  readonly scheduler: Scheduler;
  readonly intervalMs: number;
  /** Whether the app is in front now: in the background nothing is read (as the upload, D3). */
  readonly inFront: () => boolean;
  readonly check: () => Promise<void>;
}

/**
 * Runs `check` every `intervalMs` on the injected scheduler, one at a time (the next wait starts when
 * the check ends), until the returned function is called. A turn with the app in the background reads
 * nothing and only waits again.
 */
export function watchWriter({ scheduler, intervalMs, inFront, check }: WriterWatch): () => void {
  const stopped = { value: false };
  const timer = { current: null as (() => void) | null };
  const wait = (): void => {
    timer.current = scheduler.after(intervalMs, () => {
      void (inFront() ? check() : Promise.resolve())
        .catch(() => undefined)
        .then(() => {
          if (!stopped.value) wait();
        });
    });
  };
  wait();
  return () => {
    stopped.value = true;
    timer.current?.();
  };
}
