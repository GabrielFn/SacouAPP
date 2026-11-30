import type { QueryClient } from "@tanstack/react-query";

import { apiErrorOf } from "../../../services/api/api-error";
import { unwrap } from "../../../services/api/api-result";
import type { MemberType, SacouApi } from "../../../services/api/sacou-api";
import type { ExternalLink } from "../../../services/links/external-link";
import {
  applyCacheEffects,
  cacheEffectsOf,
  conflictEffects,
} from "../../../services/query/invalidation";
import type { ShareSheet } from "../../../services/share/share-sheet";
import { whatsappUrl } from "../model/invite-link";
import type { InviteLinkStore, StoredInviteLink } from "../ports/invite-link-store";
import { groupInvitesQuery } from "./group-queries";

/** The two links a phone may keep for a group. */
const INVITE_LINK_TYPES: readonly MemberType[] = ["regular", "dropIn"];

export interface InviteFlowDeps {
  readonly api: SacouApi;
  readonly store: InviteLinkStore;
  readonly client: QueryClient;
}

/** Every step names the type of the link it is about (ADR 0090); the token is never in a step. */
export type LinkStep =
  | { readonly kind: "open"; readonly memberType: MemberType }
  | { readonly kind: "regenerate"; readonly memberType: MemberType; readonly inviteId: string };

/** The cache drops the result of the link mutation, and so the token, as soon as the screen leaves. */
const DROP_WHEN_UNUSED = 0;

/** The options of the one mutation of screen 19d that holds the token in memory (ADR 0049, D7). */
export function inviteLinkMutation(deps: InviteFlowDeps, groupId: string) {
  return {
    gcTime: DROP_WHEN_UNUSED,
    mutationFn: (step: LinkStep) =>
      step.kind === "open"
        ? openInviteLink(deps, groupId, step.memberType)
        : regenerateInviteLink(deps, groupId, step.memberType, step.inviteId),
  };
}

/** A failed write of the copy does not lose the link: it is shown now, and another is made next time. */
async function keep(
  store: InviteLinkStore,
  groupId: string,
  memberType: MemberType,
  link: StoredInviteLink,
): Promise<void> {
  try {
    await store.save(groupId, memberType, link);
  } catch {
    // Nothing to tell: the screen has the link in the result of the mutation.
  }
}

async function createAndKeep(
  deps: InviteFlowDeps,
  groupId: string,
  memberType: MemberType,
): Promise<StoredInviteLink> {
  try {
    const created = await unwrap(deps.api.createInvite(groupId, memberType));
    applyCacheEffects(deps.client, cacheEffectsOf({ type: "createInvite", groupId }));
    const link = { inviteId: created.inviteId, token: created.token };
    await keep(deps.store, groupId, memberType, link);
    return link;
  } catch (error) {
    applyCacheEffects(deps.client, conflictEffects(groupId, error));
    throw error;
  }
}

/**
 * The link of one type on screen 19d: the one this phone keeps while the server still lists it with the same
 * id and the same type, otherwise a new one (ADR 0049, D7; ADR 0090, criterion 49). The token comes back only
 * here and goes to the store, never to the query cache.
 */
export async function openInviteLink(
  deps: InviteFlowDeps,
  groupId: string,
  memberType: MemberType,
): Promise<StoredInviteLink> {
  const stored = await deps.store.read(groupId, memberType);
  if (stored !== null) {
    const invites = await deps.client.query(groupInvitesQuery(deps.api, groupId, true));
    const stillValid = invites.some(
      (invite) => invite.inviteId === stored.inviteId && invite.memberType === memberType,
    );
    if (stillValid) return stored;
    await deps.store.forget(groupId, memberType);
  }
  return createAndKeep(deps, groupId, memberType);
}

/** A revoke of an invite that is already gone is what was wanted. */
function isGone(error: unknown): boolean {
  const apiError = apiErrorOf(error);
  return apiError?.kind === "problem" && apiError.code === "groups.invite-not-found";
}

async function revoke(deps: InviteFlowDeps, groupId: string, inviteId: string): Promise<void> {
  try {
    await unwrap(deps.api.revokeInvite(groupId, inviteId));
  } catch (error) {
    if (!isGone(error)) throw error;
  }
  applyCacheEffects(deps.client, cacheEffectsOf({ type: "revokeInvite", groupId }));
}

/**
 * "Desativar este link e gerar outro": revoke the one shown, forget its copy, make another of the same type.
 * The link of the other type stays valid and kept (criterion 50).
 */
export async function regenerateInviteLink(
  deps: InviteFlowDeps,
  groupId: string,
  memberType: MemberType,
  shownInviteId: string,
): Promise<StoredInviteLink> {
  await revoke(deps, groupId, shownInviteId);
  await deps.store.forget(groupId, memberType);
  return createAndKeep(deps, groupId, memberType);
}

/** "Desativar" in "Links valendo": the copy goes too when it was this one, of either type. */
export async function revokeListedInvite(
  deps: InviteFlowDeps,
  groupId: string,
  inviteId: string,
): Promise<void> {
  await revoke(deps, groupId, inviteId);
  const kept = await Promise.all(
    INVITE_LINK_TYPES.map(async (memberType) => ({
      memberType,
      link: await deps.store.read(groupId, memberType),
    })),
  );
  await Promise.all(
    kept
      .filter(({ link }) => link?.inviteId === inviteId)
      .map(({ memberType }) => deps.store.forget(groupId, memberType)),
  );
}

/** WhatsApp, and the share sheet of the system on a phone without it (ADR 0049, D7). */
export async function sendInviteOnWhatsApp(
  externalLink: ExternalLink,
  shareSheet: ShareSheet,
  message: string,
): Promise<void> {
  const opened = await externalLink.open(whatsappUrl(message));
  if (!opened) await shareSheet.share(message);
}
