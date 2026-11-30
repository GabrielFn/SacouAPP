import type { Invite } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { shortDay } from "./members.selectors";

const { activeLinks, types } = strings.invite;

export interface ActiveLinkRowModel {
  readonly inviteId: string;
  readonly text: string;
  readonly disableLabel: string;
}

/**
 * Every valid link of the group, the newest first (criterion 54), the one shown above included: "Links valendo (N)"
 * counts them all. Each row says its type. No token is ever in the list.
 */
export function activeLinkRows(invites: readonly Invite[]): readonly ActiveLinkRowModel[] {
  return [...invites]
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
    .map((invite) => {
      const day = shortDay(invite.createdAt);
      const typeName = types[invite.memberType].name;
      return {
        inviteId: invite.inviteId,
        text: activeLinks.row(typeName, day, invite.useCount),
        disableLabel: activeLinks.disableLabel(typeName, day),
      };
    });
}

/**
 * What confirming "Desativar" does: the link shown above is swapped for a new one of the same type (the QR changes,
 * criterion 54); any other is only turned off.
 */
export type DisableStep = "regenerateShown" | "revoke";

export function disableStepOf(inviteId: string, shownInviteId: string | null): DisableStep {
  return inviteId === shownInviteId ? "regenerateShown" : "revoke";
}
