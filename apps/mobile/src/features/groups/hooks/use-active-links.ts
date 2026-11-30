import { useMutation, useQueryClient } from "@tanstack/react-query";

import { errorTextOf } from "../../../services/api/api-error-text";
import { useServices } from "../../../services/services-context";
import { activeLinkRows, disableStepOf, type ActiveLinkRowModel } from "../model/active-links";
import { revokeListedInvite } from "../queries/invite-link-flow";
import { useGroupInvites } from "../queries/use-group-queries";

export interface ActiveLinksModel {
  readonly rows: readonly ActiveLinkRowModel[];
  readonly pending: boolean;
  /** The text of the last failed turn-off, or null. */
  readonly errorText: string | null;
  readonly disable: (inviteId: string) => void;
}

export interface ActiveLinksInput {
  readonly groupId: string;
  /** The id (never the token) of the link on the screen, or null. */
  readonly shownInviteId: string | null;
  /** "Desativar este link e gerar outro" of the screen: turning off the shown link swaps its QR. */
  readonly regenerateShown: () => void;
}

/** "Links valendo" at the end of screen 19d: every valid link and the way to turn each one off. */
export function useActiveLinks({
  groupId,
  shownInviteId,
  regenerateShown,
}: ActiveLinksInput): ActiveLinksModel {
  const services = useServices();
  const client = useQueryClient();
  const invites = useGroupInvites(groupId, true);
  const revoke = useMutation({
    mutationFn: (inviteId: string) =>
      revokeListedInvite(
        { api: services.sacouApi, client, store: services.inviteLinkStore },
        groupId,
        inviteId,
      ),
  });
  return {
    rows: invites.data === undefined ? [] : activeLinkRows(invites.data),
    pending: revoke.isPending,
    errorText: revoke.error === null ? null : errorTextOf(revoke.error),
    disable: (inviteId) => {
      if (disableStepOf(inviteId, shownInviteId) === "regenerateShown") regenerateShown();
      else revoke.mutate(inviteId);
    },
  };
}
