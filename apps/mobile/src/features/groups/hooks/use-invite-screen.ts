import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useReducer, type Dispatch } from "react";

import { errorTextOf } from "../../../services/api/api-error-text";
import type { MemberType } from "../../../services/api/sacou-api";
import type { QrMatrix } from "../../../services/qr/qr-encoder";
import { useServices } from "../../../services/services-context";
import {
  displayInviteLink,
  inviteLink,
  inviteTypeTexts,
  type InviteTypeTexts,
} from "../model/invite-link";
import {
  initialInviteScreenState,
  inviteScreenReducer,
  shownInviteType,
  type InviteScreenAction,
  type InviteScreenState,
} from "../model/invite-screen.reducer";
import { inviteLinkMutation, sendInviteOnWhatsApp } from "../queries/invite-link-flow";
import { useGroupSettings } from "../queries/use-group-queries";
import type { StoredInviteLink } from "../ports/invite-link-store";

/** What the screen draws once the link is ready. Built on each render, never kept (ADR 0049, D7). */
export interface ReadyInvite {
  readonly shown: string;
  readonly matrix: QrMatrix;
}

export type InviteView =
  | { readonly kind: "unavailable" }
  | { readonly kind: "loading" }
  | { readonly kind: "failed"; readonly errorText: string }
  | { readonly kind: "ready"; readonly invite: ReadyInvite };

/** "Entra como": only with mensalistas on (criterion 48). */
export interface InviteTypeChoice {
  readonly selected: MemberType;
  readonly choose: (memberType: MemberType) => void;
}

export interface InviteScreenModel {
  readonly view: InviteView;
  readonly state: InviteScreenState;
  readonly pending: boolean;
  /** The choice of the type, or `null` with mensalistas off. */
  readonly typeChoice: InviteTypeChoice | null;
  /** The words that depend on the type; `null` while the settings load. */
  readonly texts: InviteTypeTexts | null;
  /** The id (never the token) of the link on the screen. */
  readonly shownInviteId: string | null;
  readonly retry: () => void;
  readonly copy: () => void;
  readonly sendOnWhatsApp: () => void;
  readonly askRegenerate: () => void;
  readonly closeRegenerate: () => void;
  readonly regenerate: () => void;
  readonly askDisable: (inviteId: string) => void;
  readonly closeDisable: () => void;
}

interface ViewInput {
  readonly baseUrl: string | null;
  readonly link: StoredInviteLink | undefined;
  readonly failure: Error | null;
  readonly encode: (text: string) => QrMatrix;
}

/** The view of screen 19d from the base URL and the result of the mutation, pure. */
export function inviteViewOf({ baseUrl, link, failure, encode }: ViewInput): InviteView {
  if (baseUrl === null) return { kind: "unavailable" };
  if (link === undefined) {
    return failure === null
      ? { kind: "loading" }
      : { kind: "failed", errorText: errorTextOf(failure) };
  }
  return {
    kind: "ready",
    invite: {
      shown: displayInviteLink(baseUrl, link.token),
      matrix: encode(inviteLink(baseUrl, link.token)),
    },
  };
}

/**
 * `regulars.enabled` of the group, `undefined` while it loads. A failed read is "off": the screen then makes
 * only the avulso link it always made, never a mensalista one by guess.
 */
function useRegularsEnabled(groupId: string): boolean | undefined {
  const settings = useGroupSettings(groupId);
  if (settings.isError) return false;
  return settings.data?.settings.attendance.regularsEnabled;
}

interface InviteTypeModel {
  /** `undefined` while the settings load. */
  readonly memberType: MemberType | undefined;
  readonly texts: InviteTypeTexts | null;
  readonly typeChoice: InviteTypeChoice | null;
}

/** The type on the screen, its words and the choice (only with mensalistas on). */
function useInviteType(
  groupId: string,
  groupName: string,
  state: InviteScreenState,
  dispatch: Dispatch<InviteScreenAction>,
): InviteTypeModel {
  const regularsEnabled = useRegularsEnabled(groupId);
  const memberType = shownInviteType(state, regularsEnabled);
  if (memberType === undefined || regularsEnabled === undefined) {
    return { memberType: undefined, texts: null, typeChoice: null };
  }
  const choose = (chosen: MemberType) => {
    dispatch({ type: "type-chosen", memberType: chosen });
  };
  return {
    memberType,
    texts: inviteTypeTexts(groupName, memberType, regularsEnabled),
    typeChoice: regularsEnabled ? { selected: memberType, choose } : null,
  };
}

/**
 * Screen 19d. The token lives in the `InviteLinkStore` and in the result of this one mutation, which
 * the cache drops as soon as the screen leaves (`gcTime: 0`); never in a query, the reducer or a log.
 * The reducer keeps only the type picked; each type has its own link (ADR 0090, door 3).
 */
export function useInviteScreen(groupId: string, groupName: string): InviteScreenModel {
  const services = useServices();
  const client = useQueryClient();
  const deps = { api: services.sacouApi, client, store: services.inviteLinkStore };
  const baseUrl = services.inviteBaseUrl;
  const [state, dispatch] = useReducer(inviteScreenReducer, initialInviteScreenState);
  const { memberType, texts, typeChoice } = useInviteType(groupId, groupName, state, dispatch);
  // A failed "gerar outro" shows the error and "Tentar de novo", which reads the link kept again.
  const link = useMutation({
    ...inviteLinkMutation(deps, groupId),
    onSuccess: () => {
      dispatch({ type: "link-changed" });
    },
  });
  const { mutate } = link;
  const enabled = baseUrl !== null;
  useEffect(() => {
    // Opens the link of the type on the screen once per visit and per type; the mutation is the only
    // holder of the token in memory.
    if (enabled && memberType !== undefined) mutate({ kind: "open", memberType });
  }, [enabled, memberType, mutate]);

  // The link of another type, for the one render before the new step starts, is never shown.
  const current = link.variables?.memberType === memberType ? link : null;
  const stored = current?.data;
  const full = baseUrl === null || stored === undefined ? null : inviteLink(baseUrl, stored.token);
  return {
    view: inviteViewOf({
      baseUrl,
      link: stored,
      failure: current?.error ?? null,
      encode: (text) => services.qrEncoder.encode(text),
    }),
    state,
    pending: link.isPending,
    typeChoice,
    texts,
    shownInviteId: stored?.inviteId ?? null,
    retry: () => {
      if (memberType !== undefined) mutate({ kind: "open", memberType });
    },
    copy: () => {
      if (full === null) return;
      void services.clipboard.setText(full).then(() => {
        dispatch({ type: "copied" });
      });
    },
    sendOnWhatsApp: () => {
      if (full === null || texts === null) return;
      void sendInviteOnWhatsApp(services.externalLink, services.shareSheet, texts.message(full));
    },
    askRegenerate: () => {
      dispatch({ type: "regenerate-asked" });
    },
    closeRegenerate: () => {
      dispatch({ type: "regenerate-closed" });
    },
    askDisable: (inviteId) => {
      dispatch({ type: "disable-asked", inviteId });
    },
    closeDisable: () => {
      dispatch({ type: "disable-closed" });
    },
    regenerate: () => {
      dispatch({ type: "regenerate-closed" });
      if (stored !== undefined && memberType !== undefined) {
        mutate({ kind: "regenerate", memberType, inviteId: stored.inviteId });
      }
    },
  };
}
