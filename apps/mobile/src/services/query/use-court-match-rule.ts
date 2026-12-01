import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "./query-keys";

/** How often a match whose rule has no answer yet (the round is not on the phone) is read again. */
export const MATCH_RULE_RETRY_MS = 5_000;

/**
 * The rule a match started with, read once per match by the reader the court passes in. The query only
 * reads: storing the rule is the caller's, outside the query function. A reading that is no answer yet
 * (`isAnswer` false) is read again every `MATCH_RULE_RETRY_MS`; an answer is kept for the session of the
 * app, since the database holds it for good. `undefined` until it answers.
 */
export function useCourtMatchRule<T>(
  courtSessionId: string,
  matchId: string | null,
  read: (matchId: string) => Promise<T>,
  isAnswer: (reading: T) => boolean,
): T | undefined {
  return useQuery({
    queryKey: queryKeys.courtMatchRule(courtSessionId, matchId ?? ""),
    queryFn: () => read(matchId ?? ""),
    enabled: matchId !== null,
    staleTime: Infinity,
    refetchInterval: (query) => {
      const { data } = query.state;
      return data !== undefined && !isAnswer(data) ? MATCH_RULE_RETRY_MS : false;
    },
  }).data;
}
