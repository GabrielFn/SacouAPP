import type { CourtSessionState } from "@sacou/match-engine";
import { err, ok, type Result } from "@sacou/volley-rules";

import { stateOfTimeline } from "../model/court-screen.selectors";
import type { CourtRuntime } from "../ports/court-runtime";
import { countPoints, pendingEvents } from "../sync/pending-events";
import { sessionOwnership, type SessionOwnership } from "../sync/session-ownership";
import type { LoadFailureCode } from "./court-errors";
import { loadCourtSession, type LoadedSession } from "./court-session-loader";

/** The court session of a round on this device, as screens 06 and 08 need it (D1, D6). */
export interface RoundCourt {
  readonly courtSessionId: string;
  /** Matches already begun in the session, finished or not: "Partida N" is this plus one. */
  readonly startedMatches: number;
  /** A match not ended yet: a new one waits for it ("Termine a partida aberta antes."). */
  readonly openMatch: boolean;
  /** The batch this device writes: the server's `currentBatch` says whether it still does (D5). */
  readonly batch: number;
  /** Another phone took the court over (09b). */
  readonly takenOver: boolean;
  /** Screen 09c still has points to show (D6). */
  readonly refusedUnseen: boolean;
  /**
   * Points of this phone the server never got, while it still writes (S4): taking the court over
   * leaves them out, so screen 09a says so. Zero once taken over (the 09c shows the refused ones).
   */
  readonly unsentPoints: number;
  /** Whose it is for the account signed in now (D8): another account's never holds this one back. */
  readonly ownership: SessionOwnership;
}

/**
 * The court of the round on this phone was opened by another account (or by none): the account signed
 * in takes it over when the server has it, or closes it here, and is never held back by it (R104).
 */
export function heldByAnotherAccount(
  court: RoundCourt | null,
): court is RoundCourt & { readonly ownership: "other-account" | "unowned" } {
  return court?.ownership === "other-account" || court?.ownership === "unowned";
}

export function summaryOf(
  courtSessionId: string,
  state: CourtSessionState,
  loaded: Pick<LoadedSession, "context" | "sync" | "events" | "owner">,
  accountKey: string | null,
): RoundCourt {
  const openMatch = state.currentMatch !== null;
  const { takenOver, refused, refusedUnseen, ackedSequence } = loaded.sync;
  const pending = pendingEvents(loaded.events, { ...loaded.context, ackedSequence });
  return {
    courtSessionId,
    startedMatches: state.finishedMatches.length + (openMatch ? 1 : 0),
    openMatch,
    batch: loaded.context.batch,
    takenOver,
    refusedUnseen: refusedUnseen && refused.length > 0,
    unsentPoints: takenOver ? 0 : countPoints(pending),
    ownership: sessionOwnership(loaded.owner, accountKey),
  };
}

/** The state of a session from its replayed log: the log is the one source (frontend.md, rule 1). */
export async function sessionState(
  { log, replayer }: Pick<CourtRuntime, "log" | "replayer">,
  courtSessionId: string,
): Promise<Result<CourtSessionState, LoadFailureCode>> {
  const loaded = await loadCourtSession(log, replayer, courtSessionId);
  if (!loaded.ok) return loaded;
  const replayed = replayer.replay(courtSessionId, loaded.value.events);
  return replayed.ok ? ok(stateOfTimeline(replayed.value)) : err("replay-failed");
}

/** The open court session of this round, read from the log, or `null` when the device has none. */
export async function readRoundCourt(
  runtime: Pick<CourtRuntime, "log" | "replayer" | "sync">,
  roundId: string,
): Promise<Result<RoundCourt | null, LoadFailureCode>> {
  const found = await runtime.log.findOpenSessionOfRound(roundId);
  if (!found.ok) return err(found.error.code);
  if (found.value === null) return ok(null);
  const loaded = await loadCourtSession(runtime.log, runtime.replayer, found.value);
  if (!loaded.ok) return loaded;
  const replayed = runtime.replayer.replay(found.value, loaded.value.events);
  if (!replayed.ok) return err("replay-failed");
  const accountKey = await runtime.sync.ownerKey();
  return ok(summaryOf(found.value, stateOfTimeline(replayed.value), loaded.value, accountKey));
}
