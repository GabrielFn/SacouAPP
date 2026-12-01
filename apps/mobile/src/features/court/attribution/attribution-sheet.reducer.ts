import { POINT_COOLDOWN_MS } from "../court.data";
import type { AuthoredPointKind } from "./attribution.reducer";

/**
 * What "De quem foi?" says when the group asks for an author on every point (R105, criteria 38 to
 * 45): the sheet cannot be closed without an answer, so what a close or a tap does is decided here,
 * with no React. Which point is asked about comes from the log (the oldest one without an answer), so
 * this state only keeps what the person did on it, and starts over for another point.
 */
export type SheetWarning =
  /** Nothing was picked: the type and the player are both missing. */
  | "choose-kind-and-author"
  /** The type is picked: only the player is missing. */
  | "choose-author";

export interface AttributionSheetState {
  readonly pointEventId: string | null;
  /** When the sheet was first shown for this point, on the clock of the app. */
  readonly shownAt: number | null;
  /** The type the person picked; `null` until they do (no type is chosen for them). */
  readonly kind: AuthoredPointKind | null;
  readonly warning: SheetWarning | null;
  /** Why the last answer did nothing, in words. */
  readonly refusal: string | null;
}

export type AttributionSheetAction =
  /** The sheet is in front for this point (a new one, or the same after a redraw). */
  | { readonly type: "point-shown"; readonly pointEventId: string; readonly at: number }
  /** No point is asked about now: what was done on the last one is forgotten. */
  | { readonly type: "point-cleared" }
  | { readonly type: "kind-chosen"; readonly kind: AuthoredPointKind }
  /** Toque fora, X, voltar do Android. */
  | { readonly type: "close-attempted" }
  /** A player was tapped with no type picked. */
  | { readonly type: "author-attempted-without-kind" }
  | { readonly type: "command-refused"; readonly text: string };

export const INITIAL_ATTRIBUTION_SHEET: AttributionSheetState = {
  pointEventId: null,
  shownAt: null,
  kind: null,
  warning: null,
  refusal: null,
};

/** The sheet takes touches only once the wait after the point is over (700 ms, as the zones do). */
export function acceptsSheetTouch(state: AttributionSheetState, now: number): boolean {
  return state.shownAt !== null && now - state.shownAt >= POINT_COOLDOWN_MS;
}

/** What a try to close says: the type and the player, or only the player once the type is picked. */
export function warningForClose(state: AttributionSheetState): SheetWarning {
  return state.kind === null ? "choose-kind-and-author" : "choose-author";
}

export function attributionSheetReducer(
  state: AttributionSheetState,
  action: AttributionSheetAction,
): AttributionSheetState {
  switch (action.type) {
    case "point-shown":
      return state.pointEventId === action.pointEventId
        ? state
        : { ...INITIAL_ATTRIBUTION_SHEET, pointEventId: action.pointEventId, shownAt: action.at };
    case "point-cleared":
      return INITIAL_ATTRIBUTION_SHEET;
    case "kind-chosen":
      return { ...state, kind: action.kind, warning: null, refusal: null };
    case "close-attempted":
      return { ...state, warning: warningForClose(state), refusal: null };
    case "author-attempted-without-kind":
      return { ...state, warning: "choose-kind-and-author", refusal: null };
    case "command-refused":
      return { ...state, refusal: action.text, warning: null };
  }
}
