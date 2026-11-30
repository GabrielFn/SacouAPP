import type { SingleFlight } from "../../../services/single-flight/single-flight";
import { unwrap } from "../../../services/api/api-result";
import { applyCacheEffects, cacheEffectsOf } from "../../../services/query/invalidation";
import { isGroupGone } from "../model/delete-group";
import type { MemberMutationDeps } from "./member-mutations";

/**
 * "Excluir grupo" (E6.10, criteria 15 and 16): one `DELETE`, even after a double tap in the same frame (the single
 * flight). A 204, or the 404 of a group that is already gone, runs `onGone` (the screen leaves for the list of
 * groups), takes the group out of the cache, reads the list again and forgets the invite kept on the phone.
 * A 403 or a failure of the network is the error of the mutation,
 * which the dialog shows; nothing waits to be sent again (mutations never wait for the network, query-client.ts).
 */
export function deleteGroupMutation(
  deps: MemberMutationDeps,
  groupId: string,
  flight: SingleFlight<null>,
  onGone: () => void,
) {
  return {
    mutationFn: () =>
      flight.run(async () => {
        try {
          return await unwrap(deps.api.deleteGroup(groupId));
        } catch (error) {
          if (!isGroupGone(error)) throw error;
          return null;
        }
      }),
    onSuccess: async () => {
      // First away from the screen, then out of the cache: the screens of the group never render without it.
      onGone();
      applyCacheEffects(deps.client, cacheEffectsOf({ type: "deleteGroup", groupId }));
      await deps.store.remove(groupId);
    },
  };
}
