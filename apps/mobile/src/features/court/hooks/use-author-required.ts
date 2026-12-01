import type { CourtSessionTimeline } from "@sacou/match-engine";
import { useEffect } from "react";

import { useCourtMatchRule } from "../../../services/query/use-court-match-rule";
import { useServices } from "../../../services/services-context";
import { stateOfTimeline } from "../model/court-screen.selectors";
import { findSessionOrigin } from "../session/individual-points";
import {
  isAuthorRequired,
  readAuthorRequired,
  rememberMatchRule,
  type MatchRuleReading,
} from "../session/match-rule";
import { useCourtRuntime } from "./court-runtime-context";
import { useCourtSession } from "./use-court-session";

const isAnswer = (reading: MatchRuleReading) => reading.kind !== "unknown";

/**
 * Whether the match in play asks for an author on every point (R105). Needs "Ponto individual" on,
 * read live like the sheet does; the rule of the group is the one the match started with, so until
 * it is known, or with no open match, the answer is no. A rule read from the settings is stored here,
 * in an effect, never inside the query function.
 */
export function useAuthorRequired(
  timeline: CourtSessionTimeline | null,
  individualPoints: boolean,
): boolean {
  const { log, matchRules } = useCourtRuntime();
  const { courtRoundSettings } = useServices();
  const { courtSessionId } = useCourtSession();
  const matchId =
    timeline === null ? null : (stateOfTimeline(timeline).currentMatch?.matchId ?? null);
  const reading = useCourtMatchRule(
    courtSessionId,
    matchId,
    async (id) =>
      readAuthorRequired(
        matchRules,
        courtRoundSettings,
        await findSessionOrigin(log, courtSessionId),
        courtSessionId,
        id,
      ),
    isAnswer,
  );
  useEffect(() => {
    if (reading !== undefined && matchId !== null) {
      // A failed write only means the rule is read again from the round cache next time.
      void rememberMatchRule(matchRules, reading, courtSessionId, matchId).catch(() => undefined);
    }
  }, [reading, matchRules, courtSessionId, matchId]);
  return individualPoints && isAuthorRequired(reading);
}
