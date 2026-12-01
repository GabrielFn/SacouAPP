import type { StartFromDrawError, SummaryCheck } from "../session/start-from-draw";

/**
 * What the 08 offers after a start that failed (R103, question 305, option 2): `retry-or-start-anyway`
 * is "Tentar de novo" and "Começar mesmo assim"; `start-anyway` is only the second; `none` is the
 * reason alone.
 */
export type StartRecovery = "retry-or-start-anyway" | "start-anyway" | "none";

/**
 * A closed table, so a new reason has to choose: only the failures of the summary of the court offer
 * the start without it. A 403 never does: that role does not write the court, here or on the server.
 */
const RECOVERY: Readonly<Record<StartFromDrawError, StartRecovery>> = {
  "court-unread": "retry-or-start-anyway",
  "no-account": "start-anyway",
  "no-permission": "none",
  "other-round-match-open": "none",
  "other-account": "none",
  "other-account-unsent": "none",
  "match-open": "none",
  "close-other-failed": "none",
  failed: "none",
};

/**
 * The recovery of the last start. An attempt that already skipped the summary failed in the start
 * itself (no account on this phone, say), so starting anyway again would only fail the same way.
 */
export function startRecoveryOf(
  error: StartFromDrawError | null,
  attempted: SummaryCheck,
): StartRecovery {
  if (error === null || attempted === "skipped") return "none";
  return RECOVERY[error];
}
