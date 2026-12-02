import { useQuery } from "@tanstack/react-query";

import { useOnline } from "../../../services/api/use-online";
import type { MatchStats } from "../../../services/api/sacou-api";
import { useServices } from "../../../services/services-context";
import { cachedReportView, type CachedReportView } from "../../profile/model/my-matches-view";
import { myMatchesQuery } from "../../profile/queries/stats-queries";
import { matchCaptionOf } from "../model/match-stats-model";
import { matchStatsQuery, type MatchTarget } from "../queries/match-stats-queries";

export interface MatchStatsScreenModel {
  readonly view: CachedReportView<MatchStats>;
  /** "ter., 24 de nov. · Racha de terça", from the list of "Suas partidas" in the cache. */
  readonly caption: string | null;
  readonly retry: () => void;
}

/** Screen "Partida" (R105 S2): the match from the server cache, and what it says with the network. */
export function useMatchStats(target: MatchTarget): MatchStatsScreenModel {
  const { sacouApi } = useServices();
  const stats = useQuery(matchStatsQuery(sacouApi, target));
  const caption = useQuery({
    ...myMatchesQuery(sacouApi),
    select: (report) => matchCaptionOf(report, target.matchId),
  });
  const online = useOnline();
  return {
    view: cachedReportView(stats, online),
    caption: caption.data ?? null,
    retry: () => {
      void stats.refetch();
    },
  };
}
