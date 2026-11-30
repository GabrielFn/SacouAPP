import type { QueryClient } from "@tanstack/react-query";

import { unwrap } from "../../../services/api/api-result";
import type { SacouApi } from "../../../services/api/sacou-api";
import { applyCacheEffects, cacheEffectsOf } from "../../../services/query/invalidation";
import { normalizeText } from "../model/create-group.selectors";

export interface RenameGroupDeps {
  readonly api: SacouApi;
  readonly client: QueryClient;
}

/**
 * "Nome do grupo" (E6.12, S4): `PATCH /v1/groups/{groupId}` with the trimmed name; the group and the list
 * of groups are read again, so the title, the card of tab Grupos and screen 19 show the new name.
 */
export function renameGroupMutation(deps: RenameGroupDeps, groupId: string) {
  return {
    mutationFn: (name: string) => unwrap(deps.api.renameGroup(groupId, normalizeText(name))),
    onSuccess: () => {
      applyCacheEffects(deps.client, cacheEffectsOf({ type: "renameGroup", groupId }));
    },
  };
}
