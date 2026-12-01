import { useQuery } from "@tanstack/react-query";

import { queryKeys } from "./query-keys";

/**
 * The rule a match started with, resolved once per match by the reader the court passes in (it reads
 * the stored rule or stores the one of the settings right now). Kept for the session of the app: the
 * database holds it for good, so there is no copy to go stale. `undefined` until it answers.
 */
export function useCourtMatchRule(
  courtSessionId: string,
  matchId: string | null,
  resolve: (matchId: string) => Promise<boolean>,
): boolean | undefined {
  return useQuery({
    queryKey: queryKeys.courtMatchRule(courtSessionId, matchId ?? ""),
    queryFn: () => resolve(matchId ?? ""),
    enabled: matchId !== null,
    staleTime: Infinity,
  }).data;
}
