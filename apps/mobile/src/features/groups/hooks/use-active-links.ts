import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useServices } from "../../../services/services-context";
import { activeLinkRows, type ActiveLinkRowModel } from "../model/active-links";
import { revokeListedInvite } from "../queries/invite-link-flow";
import { useGroupInvites } from "../queries/use-group-queries";

export interface ActiveLinksModel {
  readonly rows: readonly ActiveLinkRowModel[];
  readonly pending: boolean;
  readonly disable: (inviteId: string) => void;
}

/** "Links valendo" at the end of screen 19d: the other valid links and the way to turn each one off. */
export function useActiveLinks(groupId: string, shownInviteId: string | null): ActiveLinksModel {
  const services = useServices();
  const client = useQueryClient();
  const invites = useGroupInvites(groupId, true);
  const disable = useMutation({
    mutationFn: (inviteId: string) =>
      revokeListedInvite(
        { api: services.sacouApi, client, store: services.inviteLinkStore },
        groupId,
        inviteId,
      ),
  });
  return {
    rows: invites.data === undefined ? [] : activeLinkRows(invites.data, shownInviteId),
    pending: disable.isPending,
    disable: (inviteId) => {
      disable.mutate(inviteId);
    },
  };
}
