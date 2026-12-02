import { useLocalSearchParams } from "expo-router";

import { MatchStatsScreen } from "../../../../../../features/match-stats/ui/MatchStatsScreen";

/** Screen "Partida" (R105 S2), opened by a line of "Suas partidas". Only ids in the route. */
export default function MatchStatsRoute() {
  const { groupId, roundId, matchId } = useLocalSearchParams<{
    groupId: string;
    roundId: string;
    matchId: string;
  }>();
  return <MatchStatsScreen target={{ groupId, roundId, matchId }} />;
}
