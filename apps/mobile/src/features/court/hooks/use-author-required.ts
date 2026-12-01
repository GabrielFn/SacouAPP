import type { CourtSessionTimeline } from "@sacou/match-engine";

import { useCourtMatchRule } from "../../../services/query/use-court-match-rule";
import { useServices } from "../../../services/services-context";
import { stateOfTimeline } from "../model/court-screen.selectors";
import { findSessionOrigin } from "../session/individual-points";
import { resolveAuthorRequired } from "../session/match-rule";
import { useCourtRuntime } from "./court-runtime-context";
import { useCourtSession } from "./use-court-session";

/**
 * Whether the match in play asks for an author on every point (R105). Needs "Ponto individual" on,
 * read live like the sheet does; the rule of the group is the one the match started with, so until
 * it is known, or with no open match, the answer is no.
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
  const required = useCourtMatchRule(courtSessionId, matchId, async (id) =>
    resolveAuthorRequired(
      matchRules,
      courtRoundSettings,
      await findSessionOrigin(log, courtSessionId),
      courtSessionId,
      id,
    ),
  );
  return individualPoints && required === true;
}
