import type { CourtLogResult } from "../../court/ports/court-event-log";
import type { SingleFlight } from "../../../services/single-flight/single-flight";
import { unwrap } from "../../../services/api/api-result";
import { applyCacheEffects, cacheEffectsOf } from "../../../services/query/invalidation";
import { isGroupGone } from "../model/delete-group";
import type { MemberMutationDeps } from "./member-mutations";

/**
 * The court sessions of the deleted group leave this phone (E6.10, criterion 33): the real one is the
 * `CourtEventLog`, the fake one `createFakeCourtEventLog`.
 */
export interface CourtGroupForget {
  forgetSessionsOfGroup(groupId: string): Promise<CourtLogResult<number>>;
}

export interface DeleteGroupDeps extends MemberMutationDeps {
  readonly court: CourtGroupForget;
}

/**
 * Never blocks what follows the deletion: the group is already gone on the server, so a failure is dropped, without a
 * log (as the court of a deleted account, delete-account-flow.ts).
 */
async function forgetCourtSessions(court: CourtGroupForget, groupId: string): Promise<void> {
  try {
    await court.forgetSessionsOfGroup(groupId);
  } catch {
    // Dropped on purpose: see above.
  }
}

/**
 * "Excluir grupo" (E6.10, criteria 15, 16 and 33): one `DELETE`, even after a double tap in the same frame (the single
 * flight). A 204, or the 404 of a group that is already gone, runs `onGone` (the screen leaves for the list of
 * groups), takes the group out of the cache, reads the list again, forgets the court sessions of the group and the
 * invite kept on the phone. A 403 or a failure of the network is the error of the mutation,
 * which the dialog shows; nothing waits to be sent again (mutations never wait for the network, query-client.ts).
 */
export function deleteGroupMutation(
  deps: DeleteGroupDeps,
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
      // The court first: it never throws, so a store that fails to forget the invite still leaves no court behind.
      await forgetCourtSessions(deps.court, groupId);
      await deps.store.remove(groupId);
    },
  };
}
