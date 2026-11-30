/**
 * The local state of "Ajustes do grupo" on the group screen (E6.12, S4; frontend.md, rule 4): which sheet
 * is open, the name being typed, whether it is on its way and the text of a refused save. The name shown
 * outside the sheet is never kept here: it is read from the group in the query cache (rule 1).
 */
export type GroupAdjustmentsState =
  | { readonly kind: "closed" }
  | { readonly kind: "leave" }
  | {
      readonly kind: "rename";
      readonly draft: string;
      readonly saving: boolean;
      /** The text of the last refused save, kept until the next keystroke or save. */
      readonly errorText: string | null;
    };

export type GroupAdjustmentsAction =
  | { readonly type: "rename-opened"; readonly name: string }
  | { readonly type: "name-typed"; readonly text: string }
  | { readonly type: "save-started" }
  | { readonly type: "save-failed"; readonly errorText: string }
  | { readonly type: "saved" }
  | { readonly type: "leave-asked" }
  | { readonly type: "closed" };

export const initialGroupAdjustmentsState: GroupAdjustmentsState = { kind: "closed" };

const CLOSED: GroupAdjustmentsState = initialGroupAdjustmentsState;

type RenameState = Extract<GroupAdjustmentsState, { readonly kind: "rename" }>;
type RenameAction = Extract<
  GroupAdjustmentsAction,
  { readonly type: "name-typed" | "save-started" | "save-failed" | "saved" }
>;

/** What the sheet of the name does with a keystroke and with the way of a save. */
function renameReducer(state: RenameState, action: RenameAction): GroupAdjustmentsState {
  switch (action.type) {
    case "name-typed":
      return state.saving ? state : { ...state, draft: action.text, errorText: null };
    case "save-started":
      return { ...state, saving: true, errorText: null };
    case "save-failed":
      return { ...state, saving: false, errorText: action.errorText };
    case "saved":
      return CLOSED;
  }
}

/** A save on its way keeps the sheet: "Cancelar" waits for the answer. */
function isSaving(state: GroupAdjustmentsState): boolean {
  return state.kind === "rename" && state.saving;
}

export function groupAdjustmentsReducer(
  state: GroupAdjustmentsState,
  action: GroupAdjustmentsAction,
): GroupAdjustmentsState {
  switch (action.type) {
    case "rename-opened":
      return { kind: "rename", draft: action.name, saving: false, errorText: null };
    case "leave-asked":
      return { kind: "leave" };
    case "closed":
      return isSaving(state) ? state : CLOSED;
    case "name-typed":
    case "save-started":
    case "save-failed":
    case "saved":
      return state.kind === "rename" ? renameReducer(state, action) : state;
  }
}
