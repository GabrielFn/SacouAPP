import type { GroupRole } from "../../../services/api/sacou-api";
import type { RoundCourt } from "../session/round-court";
import { opensTakeover, type CourtSummaryLookup } from "./court-summary-lookup";
import { writesCourt } from "./take-over-offer";
import type { TakeoverFailure } from "./takeover.reducer";

/** Where the round stands for its court: open, over (`endsAt` passed or closed early) or canceled. */
export type RoundCourtPhase = "open" | "ended" | "canceled";

/**
 * Whether the summary of the court of the round is read at all: only for a role the API answers
 * (`WriteCourt`), and never for a canceled round.
 */
export function readsRoundCourt(role: GroupRole, phase: RoundCourtPhase): boolean {
  return writesCourt(role) && phase !== "canceled";
}

export interface RoundCourtOfferInput {
  readonly role: GroupRole;
  readonly phase: RoundCourtPhase;
  readonly lookup: CourtSummaryLookup | undefined;
  /** An open session of this round on this phone. */
  readonly hasLocalCourt: boolean;
}

/**
 * Whether "Abrir quadra" shows on the round (screens 06 and 26; R103, questions Q2 and Q4):
 * - only to a role that writes the court (admin, co-admin, scorekeeper), never on a canceled round;
 * - while the round is open: with a session of the round on this phone, or a stream on the server;
 * - once it is over: only while the server still has a match open, so someone can take it over
 *   (the racha that runs late, or a round closed with the court forgotten on another phone).
 */
export function offersRoundCourt({
  role,
  phase,
  lookup,
  hasLocalCourt,
}: RoundCourtOfferInput): boolean {
  if (!readsRoundCourt(role, phase)) return false;
  if (phase === "ended") return lookup?.status === "found" && lookup.summary.scoreboard !== null;
  return hasLocalCourt || lookup?.status === "found";
}

/** What a tap on "Abrir quadra" does, from the summary just read and the session of this phone. */
export type RoundCourtStep =
  | { readonly kind: "take-over" }
  | { readonly kind: "court"; readonly courtSessionId: string }
  /** Nothing opens: the summary did not come and this phone has no court of the round (R103, S4). */
  | { readonly kind: "failed"; readonly reason: TakeoverFailure };

/**
 * Screen 09a when this phone does not write the stream; its own court otherwise (also when the summary
 * failed: the upload settles who writes). Without a court here, a summary that did not come is said,
 * never ignored.
 */
export function roundCourtStep(
  lookup: CourtSummaryLookup | undefined,
  local: RoundCourt | null,
): RoundCourtStep {
  if (opensTakeover(lookup, local)) return { kind: "take-over" };
  if (local !== null) return { kind: "court", courtSessionId: local.courtSessionId };
  if (lookup?.status === "failed") return { kind: "failed", reason: lookup.reason };
  return { kind: "failed", reason: lookup === undefined ? "offline" : "not-found" };
}

/** The entry between taps: at rest, reading the summary, or saying why nothing opened. */
export type RoundCourtEntryState =
  | { readonly status: "idle" }
  | { readonly status: "reading" }
  | { readonly status: "failed"; readonly reason: TakeoverFailure };

export type RoundCourtEntryAction =
  | { readonly type: "asked" }
  | { readonly type: "opened" }
  | { readonly type: "failed"; readonly reason: TakeoverFailure };

export const INITIAL_ROUND_COURT_ENTRY: RoundCourtEntryState = { status: "idle" };

export function roundCourtEntryReducer(
  state: RoundCourtEntryState,
  action: RoundCourtEntryAction,
): RoundCourtEntryState {
  switch (action.type) {
    case "asked":
      return state.status === "reading" ? state : { status: "reading" };
    case "opened":
      return INITIAL_ROUND_COURT_ENTRY;
    case "failed":
      return { status: "failed", reason: action.reason };
  }
}
