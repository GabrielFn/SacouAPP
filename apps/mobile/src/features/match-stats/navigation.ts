import type { Href } from "expo-router";

import type { MatchTarget } from "./queries/match-stats-queries";

/** Screen "Partida" (R105 S2): only ids in the route, the numbers come from the server cache. */
export function matchStatsHref({ groupId, roundId, matchId }: MatchTarget): Href {
  return {
    pathname: "/groups/[groupId]/rounds/[roundId]/matches/[matchId]",
    params: { groupId, roundId, matchId },
  };
}
