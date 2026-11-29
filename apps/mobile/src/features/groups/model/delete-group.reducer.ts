/**
 * The dialog of "Excluir grupo" (E6.10): closed, or open with what the admin typed. Whether the call is on its way or
 * failed is the mutation's status, never a field here (frontend.md, rule 1).
 */
export type DeleteGroupDialogState =
  | { readonly kind: "closed" }
  | { readonly kind: "open"; readonly typed: string };

export type DeleteGroupDialogAction =
  | { readonly type: "opened" }
  | { readonly type: "typed"; readonly text: string }
  /** "Cancelar", the backdrop or the end of the deletion: the typed name is dropped (criterion 19). */
  | { readonly type: "closed" };

export const closedDeleteGroupDialog: DeleteGroupDialogState = { kind: "closed" };

export function deleteGroupDialogReducer(
  state: DeleteGroupDialogState,
  action: DeleteGroupDialogAction,
): DeleteGroupDialogState {
  switch (action.type) {
    case "opened":
      return { kind: "open", typed: "" };
    case "typed":
      return state.kind === "open" ? { kind: "open", typed: action.text } : state;
    case "closed":
      return closedDeleteGroupDialog;
  }
}
