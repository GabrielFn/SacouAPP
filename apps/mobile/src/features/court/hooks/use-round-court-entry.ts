import { useRouter } from "expo-router";
import { useCallback, useReducer } from "react";

import type { GroupRole } from "../../../services/api/sacou-api";
import { useOnline } from "../../../services/api/use-online";
import { strings } from "../../../strings/pt-BR";
import { courtHref, takeOverHref } from "../navigation";
import type { CourtSessionOrigin } from "../ports/court-event-log";
import {
  INITIAL_ROUND_COURT_ENTRY,
  offersRoundCourt,
  readsRoundCourt,
  roundCourtEntryReducer,
  roundCourtStep,
  type RoundCourtPhase,
} from "../takeover/round-court-entry";
import { roundCourtEntryTexts } from "../takeover/round-court-entry-texts";
import { useCourtSummaryLookup } from "./use-court-summary-lookup";
import { useRoundCourt } from "./use-round-court";

export interface RoundCourtEntry {
  /**
   * "Abrir quadra" shows: a session of the round on this phone or a stream on the server (D5), for a
   * role that writes the court; after the end of the round, only with a match still open on the
   * server (R103). It stays while the last tap failed, so it can be tried again.
   */
  readonly available: boolean;
  /** "Abrir quadra", or "Tentar de novo" after a tap that opened nothing. */
  readonly label: string;
  /** Why the last tap opened nothing (R103, S4), or `null`. */
  readonly notice: string | null;
  /** Reads the summary again and opens the 09a or the court. */
  readonly open: () => void;
}

export interface RoundCourtEntryOptions {
  readonly role: GroupRole;
  readonly phase: RoundCourtPhase;
}

/**
 * "Abrir quadra" of screens 06 and 26 (E4.11, D5, case a; R103): the summary is read first, and the
 * 09a comes when this phone does not write the stream of the round. With no network (as the phone
 * tells it) and a court of the round here, that court opens at once, as before. A summary that did not
 * come with no court here is said, with "Tentar de novo": the tap never does nothing.
 */
export function useRoundCourtEntry(
  origin: CourtSessionOrigin,
  { role, phase }: RoundCourtEntryOptions,
): RoundCourtEntry {
  const router = useRouter();
  const online = useOnline();
  const read = useRoundCourt(origin.roundId);
  const court = read.status === "read" ? read.court : null;
  const summary = useCourtSummaryLookup(origin, readsRoundCourt(role, phase));
  const [state, dispatch] = useReducer(roundCourtEntryReducer, INITIAL_ROUND_COURT_ENTRY);
  const { refresh } = summary;
  const reading = state.status === "reading";
  const open = useCallback(() => {
    if (reading) return;
    void (async () => {
      dispatch({ type: "asked" });
      const lookup = online || court === null ? await refresh() : undefined;
      const step = roundCourtStep(lookup, court);
      if (step.kind === "failed") {
        dispatch({ type: "failed", reason: step.reason });
        return;
      }
      dispatch({ type: "opened" });
      router.push(
        step.kind === "take-over"
          ? takeOverHref(origin)
          : courtHref("court", { courtSessionId: step.courtSessionId }),
      );
    })();
  }, [reading, online, refresh, court, router, origin]);
  const offered = offersRoundCourt({
    role,
    phase,
    lookup: summary.lookup,
    hasLocalCourt: court !== null,
  });
  return {
    available: offered || state.status === "failed",
    ...roundCourtEntryTexts(state, strings.rounds.detail.openCourt),
    open,
  };
}
