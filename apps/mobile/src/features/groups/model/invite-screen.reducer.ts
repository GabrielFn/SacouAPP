import type { MemberType } from "../../../services/api/sacou-api";

/**
 * The local state of screen 19d (frontend.md, rule 4). The token is not here: it lives in the
 * `InviteLinkStore` and in the result of the mutation that read or made it (ADR 0049, D7). Only the type the
 * admin picked is kept, never the link of that type.
 */
export interface InviteScreenState {
  /** The type the admin tapped; `null` until then, so the screen opens on the default of the group (question 267). */
  readonly chosenType: MemberType | null;
  readonly confirmingRegenerate: boolean;
  readonly copied: boolean;
  /** The id of the listed link waiting for the "Desativar este link?" answer. */
  readonly disablingInviteId: string | null;
}

export type InviteScreenAction =
  | { readonly type: "type-chosen"; readonly memberType: MemberType }
  | { readonly type: "regenerate-asked" }
  | { readonly type: "regenerate-closed" }
  | { readonly type: "disable-asked"; readonly inviteId: string }
  | { readonly type: "disable-closed" }
  | { readonly type: "copied" }
  | { readonly type: "link-changed" };

export const initialInviteScreenState: InviteScreenState = {
  chosenType: null,
  confirmingRegenerate: false,
  copied: false,
  disablingInviteId: null,
};

export function inviteScreenReducer(
  state: InviteScreenState,
  action: InviteScreenAction,
): InviteScreenState {
  switch (action.type) {
    case "type-chosen":
      // Another link is about to show: "Link copiado" and an open confirmation spoke of the old one.
      return {
        ...state,
        chosenType: action.memberType,
        copied: false,
        confirmingRegenerate: false,
      };
    case "regenerate-asked":
      return { ...state, confirmingRegenerate: true };
    case "regenerate-closed":
      return { ...state, confirmingRegenerate: false };
    case "disable-asked":
      return { ...state, disablingInviteId: action.inviteId };
    case "disable-closed":
      return { ...state, disablingInviteId: null };
    case "copied":
      return { ...state, copied: true };
    case "link-changed":
      // "Link copiado" spoke of the old link; the type picked stays.
      return { ...initialInviteScreenState, chosenType: state.chosenType };
  }
}

/**
 * The type of the link on the screen: with mensalistas on, the one picked, or "Mensalista" before any tap
 * (question 267); with mensalistas off, always avulso. `undefined` while the settings load: no link is opened
 * before the type is known, so a link of the wrong type is never made.
 */
export function shownInviteType(
  state: InviteScreenState,
  regularsEnabled: boolean | undefined,
): MemberType | undefined {
  if (regularsEnabled === undefined) return undefined;
  if (!regularsEnabled) return "dropIn";
  return state.chosenType ?? "regular";
}
