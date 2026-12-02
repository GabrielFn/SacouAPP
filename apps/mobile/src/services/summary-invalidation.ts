import type { QueryClient } from "@tanstack/react-query";

import { queryKeys } from "./query/query-keys";

export interface AcknowledgedRound {
  readonly groupId: string;
  readonly roundId: string;
}

/**
 * The server confirmed points of a round: its summary, its matches (screen "Partida") and the person's own numbers and matches (screen 14) are read
 * again (E4.12, R99). Kept apart from the gate so the rule is tested with a client, without the screens.
 */
export function invalidateSummaryOfRound(
  client: Pick<QueryClient, "invalidateQueries">,
  { groupId, roundId }: AcknowledgedRound,
): void {
  void client.invalidateQueries({ queryKey: queryKeys.roundSummary(groupId, roundId) });
  void client.invalidateQueries({ queryKey: queryKeys.roundMatchStats(groupId, roundId) });
  void client.invalidateQueries({ queryKey: queryKeys.myStats() });
  void client.invalidateQueries({ queryKey: queryKeys.myMatches() });
}
