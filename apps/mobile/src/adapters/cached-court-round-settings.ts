import type { QueryClient } from "@tanstack/react-query";

import type { CourtSessionOrigin } from "../features/court/ports/court-event-log";
import type { CourtRoundSettings } from "../features/court/ports/court-round-settings";
import { roundSettingsOf } from "../features/rounds/model/round-detail";
import type { Round } from "../services/api/sacou-api";
import { queryKeys } from "../services/query/query-keys";

/**
 * The settings of the round from the TanStack cache, persisted for the week (E4.2), so the court reads
 * them with no network. The value is read on each call: the cache is the one source.
 */
export function createCachedCourtRoundSettings(client: QueryClient): CourtRoundSettings {
  const settingsOf = ({ groupId, roundId }: CourtSessionOrigin) => {
    const round = client.getQueryData<Round>(queryKeys.round(groupId, roundId));
    return round === undefined ? null : roundSettingsOf(round)?.values.mvp;
  };
  return {
    individualPoints: (origin) => settingsOf(origin)?.individualPoints ?? false,
    individualPointsRequired: (origin) => {
      const mvp = settingsOf(origin);
      return mvp === null || mvp === undefined
        ? null
        : mvp.individualPoints && mvp.individualPointsRequired;
    },
  };
}
