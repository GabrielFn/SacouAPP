import type { Invite } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { shortDay } from "./members.selectors";

const { activeLinks } = strings.invite;

export interface ActiveLinkRowModel {
  readonly inviteId: string;
  readonly text: string;
  readonly disableLabel: string;
}

/**
 * The other valid links of the group, the newest first. The link shown on the screen is left out: it has
 * its own "Desativar este link e gerar outro". No token is ever in the list.
 */
export function activeLinkRows(
  invites: readonly Invite[],
  shownInviteId: string | null,
): readonly ActiveLinkRowModel[] {
  return invites
    .filter((invite) => invite.inviteId !== shownInviteId)
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
    .map((invite) => {
      const day = shortDay(invite.createdAt);
      return {
        inviteId: invite.inviteId,
        text: activeLinks.created(day, invite.useCount),
        disableLabel: activeLinks.disableLabel(day),
      };
    });
}
