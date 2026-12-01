import { err, ok, type Result } from "@sacou/volley-rules";

import type { CourtRuntime } from "../ports/court-runtime";
import { sessionOwnership } from "../sync/session-ownership";

/** Why the match of another account was left open: only codes. */
export type CloseForeignCourtError =
  /** It is this account's after all: its match is ended by its own ways (R97), never just closed. */
  | "own"
  /** Nobody is signed in (or the account was not read yet): nothing is closed for no one. */
  | "no-account"
  | "failed";

/**
 * "Fechar e começar" (R104, ADR 0067): a match another account (or none) left open on this phone is
 * closed here so the account signed in may open its own court. Nothing is appended and nothing is
 * erased: this account never writes that session (D8), so the match gets no end from here, and its
 * points stay in the log. `findSessionsToSync` reads the closed sessions too, so they still leave
 * when the account that opened it signs in on this phone. The ownership is read again at the tap: a
 * session of the account signed in is refused. Idempotent: closing a closed session changes nothing.
 */
export async function closeForeignCourt(
  runtime: Pick<CourtRuntime, "log" | "sync">,
  courtSessionId: string,
): Promise<Result<void, CloseForeignCourtError>> {
  const { log, sync } = runtime;
  const stored = await log.load(courtSessionId);
  if (!stored.ok) return err("failed");
  const ownership = sessionOwnership(stored.value, await sync.ownerKey());
  if (ownership === "own") return err("own");
  if (ownership === "account-pending") return err("no-account");
  const closed = await log.closeSession(courtSessionId);
  return closed.ok ? ok(undefined) : err("failed");
}
