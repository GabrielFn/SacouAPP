import { useQuery } from "@tanstack/react-query";

import { useOnline } from "../../../services/api/use-online";
import { useServices } from "../../../services/services-context";
import { myMatchesView, type MyMatchesView } from "../model/my-matches-view";
import { myMatchesQuery } from "../queries/stats-queries";

export interface MyMatchesModel {
  readonly view: MyMatchesView;
  readonly retry: () => void;
}

/** The person's matches of the season (R105) and what they say with the network, derived on each render. */
export function useMyMatches(): MyMatchesModel {
  const { sacouApi } = useServices();
  const matches = useQuery(myMatchesQuery(sacouApi));
  const online = useOnline();
  return {
    view: myMatchesView(matches, online),
    retry: () => {
      void matches.refetch();
    },
  };
}
