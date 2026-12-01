import { err, ok, type Result } from "@sacou/volley-rules";

import type { CourtSessionOrigin } from "../../court/ports/court-event-log";
import type { CourtRuntime } from "../../court/ports/court-runtime";
import {
  ensureRoundCourtSession,
  type EnsureRoundCourtError,
} from "../../court/session/ensure-round-court-session";
import { closeForeignCourt } from "../../court/session/close-foreign-court";
import { closeStaleCourt } from "../../court/session/close-stale-court";
import { heldByAnotherAccount, type RoundCourt } from "../../court/session/round-court";
import { startCourtMatch } from "../../court/session/start-court-match";
import { opensTakeover, type CourtSummaryLookup } from "../../court/takeover/court-summary-lookup";
import type { TakeoverFailure } from "../../court/takeover/takeover.reducer";
import { buildMatchStart, type MatchStartInput } from "../model/match-start";
import type { CloseFirst } from "../model/other-court-view";

/** Why the match did not start; only codes, never a value of the draw. */
export type StartFromDrawError =
  | "other-round-match-open"
  | "other-account"
  /**
   * Another account opened the court of this round on this phone and the server has no stream of it:
   * nothing to take over, so the sheet asks to close it here first (R104).
   */
  | "other-account-unsent"
  | "no-account"
  | "match-open"
  /** The match of another round was not ended (R97, D5) nor closed (R104): nothing started. */
  | "close-other-failed"
  /** The server did not say whether another phone marks this round, and this one has no court (R103). */
  | "court-unread"
  /** The server refused the summary to this account (403): its role does not write the court (R103). */
  | "no-permission"
  | "failed";

/** The session errors the pre-game says as they are; a load that failed is the generic line. */
function sessionError(error: EnsureRoundCourtError): StartFromDrawError {
  return error.code === "load-failed" ? "failed" : error.code;
}

/**
 * Closes the match confirmed on its sheet: one of this account gets its end and closes (R97, D5);
 * one of another account only closes on this phone, with nothing written to it (R104).
 */
async function closeConfirmed(
  runtime: CourtRuntime,
  closeFirst: CloseFirst,
): Promise<StartFromDrawError | null> {
  if (closeFirst.kind === "forgotten") {
    const ended = await closeStaleCourt(runtime, closeFirst.courtSessionId);
    return ended.ok ? null : "close-other-failed";
  }
  const closed = await closeForeignCourt(runtime, closeFirst.courtSessionId);
  if (closed.ok) return null;
  return closed.error === "no-account" ? "no-account" : "close-other-failed";
}

/**
 * "Começar partida" (D7): the session of the round on this device, then the `MatchStarted` of the draw
 * through the one public door of the court. The session comes back, for `router.replace` to the court.
 * `closeFirst` is the match of another round confirmed on its sheet (R97, D5; R104): it is closed
 * first, and nothing starts when that fails.
 */
export async function startFromDraw(
  runtime: CourtRuntime,
  origin: CourtSessionOrigin,
  input: MatchStartInput,
  closeFirst: CloseFirst | null = null,
): Promise<Result<string, StartFromDrawError>> {
  const payload = buildMatchStart(input, runtime.ids.newId());
  if (!payload.ok) return err("failed");
  if (closeFirst !== null) {
    const failure = await closeConfirmed(runtime, closeFirst);
    if (failure !== null) return err(failure);
  }
  const session = await ensureRoundCourtSession(runtime, origin);
  if (!session.ok) {
    return err(sessionError(session.error));
  }
  const started = await startCourtMatch(
    { ...runtime, courtSessionId: session.value },
    payload.value,
  );
  if (started.ok) return ok(session.value);
  const refusedAsOpen =
    started.error.code === "refused" && started.error.reason === "match-already-open";
  return err(refusedAsOpen ? "match-open" : "failed");
}

/** Where "Começar partida" leads: the court that started, or the 09a of the court of the round. */
export type CourtOpening =
  { readonly kind: "court"; readonly courtSessionId: string } | { readonly kind: "take-over" };

/**
 * Whether the start asks the server first (question 305): `read` is every "Começar partida";
 * `skipped` is "Começar mesmo assim", which starts as offline does, on a court of this phone that the
 * server may refuse later (09c) when another phone already marks the round.
 */
export type SummaryCheck = "read" | "skipped";

export interface StartOrTakeOverDeps {
  readonly check: SummaryCheck;
  /** The summary read now, or `undefined` offline: offline the match starts as before. */
  readonly lookUp: () => Promise<CourtSummaryLookup | undefined>;
  readonly local: RoundCourt | null;
  /** The session confirmed on a sheet to be closed before the start; absent or `null` for none. */
  readonly confirmedClose?: string | null;
  readonly start: () => Promise<Result<string, StartFromDrawError>>;
}

/**
 * Whether the start waits for the sheet (R104): another account opened the court of this round on this
 * phone, the server answered that it has no stream of the round (so there is nothing to take over),
 * and closing that session was not confirmed yet.
 */
function asksToCloseFirst(
  lookup: CourtSummaryLookup | undefined,
  { local, confirmedClose }: Pick<StartOrTakeOverDeps, "local" | "confirmedClose">,
): boolean {
  return (
    lookup?.status === "none" &&
    heldByAnotherAccount(local) &&
    local.courtSessionId !== confirmedClose
  );
}

/**
 * What each failure of the summary does to the start, as a closed table: a session that is over (401,
 * another account) and a role that does not write the court (403) say so in their own words, never
 * "try again in a moment"; no answer at all starts as before; the rest waits for the summary.
 */
const SUMMARY_BLOCKS: Readonly<Record<TakeoverFailure, StartFromDrawError | null>> = {
  offline: null,
  "not-found": null,
  "no-account": "no-account",
  "no-permission": "no-permission",
  failed: "court-unread",
  "import-invalid": "court-unread",
  "writers-limit": "court-unread",
};

/**
 * Why the start does not go on after the summary (R103, S4), or `null`: the server answered with a
 * failure and this phone has no court of the round, so a new court here could run beside the one
 * another phone marks, and its points would be refused later. A 429 past its waits and a 5xx are
 * `court-unread`; a 401 and a 403 are their own reasons. Offline (no answer at all) starts as before.
 */
export function summaryBlockOf(
  lookup: CourtSummaryLookup | undefined,
  local: RoundCourt | null,
): StartFromDrawError | null {
  if (lookup?.status !== "failed" || local !== null) return null;
  return SUMMARY_BLOCKS[lookup.reason];
}

/**
 * "Começar partida" with a network (E4.11, D5, case a): when the server has a stream of the round this
 * phone does not write, the 09a comes first and nothing is started here. Nothing starts either while
 * the summary fails with a network (`court-unread`, or the reason of the account): the sheet says so,
 * and offers what `startRecoveryOf` allows. A `skipped` check never asks the server (question 305).
 * A court another account opened here for this round is taken over through the 09a when the server
 * has it; when the server has none, it is closed here only after its sheet (R104).
 */
export async function startOrTakeOver(
  deps: StartOrTakeOverDeps,
): Promise<Result<CourtOpening, StartFromDrawError>> {
  const lookup = deps.check === "skipped" ? undefined : await deps.lookUp();
  if (opensTakeover(lookup, deps.local)) return ok({ kind: "take-over" });
  const block = summaryBlockOf(lookup, deps.local);
  if (block !== null) return err(block);
  if (asksToCloseFirst(lookup, deps)) return err("other-account-unsent");
  const started = await deps.start();
  return started.ok ? ok({ kind: "court", courtSessionId: started.value }) : started;
}
