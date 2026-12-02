import { queryOptions } from "@tanstack/react-query";

import { unwrap } from "../../../services/api/api-result";
import type { SacouApi } from "../../../services/api/sacou-api";
import { queryKeys } from "../../../services/query/query-keys";

/** A finished match only changes by a correction, which marks it old (`invalidateSummaryOfRound`). */
export const MATCH_STATS_STALE_MS = 60_000;

/** Which match screen "Partida" shows: only ids, as in its route. */
export interface MatchTarget {
  readonly groupId: string;
  readonly roundId: string;
  readonly matchId: string;
}

/** The general data of a match (R105 S2): under the round, so leaving the group drops it with the rest. */
export function matchStatsQuery(api: SacouApi, { groupId, roundId, matchId }: MatchTarget) {
  return queryOptions({
    queryKey: queryKeys.matchStats(groupId, roundId, matchId),
    queryFn: () => unwrap(api.getMatchStats(groupId, roundId, matchId)),
    staleTime: MATCH_STATS_STALE_MS,
  });
}
