import type { MemberId } from "@sacou/match-engine";

import type { DrawTeamsAnswer } from "../../../services/api/sacou-api";
import {
  arrangementOf,
  placeOf,
  sameLock,
  sameTeam,
  type DrawArrangement,
  type DrawLock,
} from "./draw-arrangement";
import { lockOutcome, swapOutcome, unlockMember, type DrawNotice } from "./player-tap";
import { initialPreGameChoices, type PreGameChoices } from "./pre-game";
import {
  isPreGameAction,
  preGameReducer,
  type DrawSheet,
  type PreGameAction,
} from "./pre-game.reducer";

/** What a second name does: swap the two (the default) or lock them together. */
export type DrawMode = "swap" | "lock";

/**
 * The flow of screen 07 (frontend.md, rule 4; ADR 0061). The draw is the one answer of a command that stores
 * nothing on the server and is edited by the swaps, so it lives only here: never in the query cache. The
 * request status stays in the TanStack mutation; titles, the meter and the hints are derived.
 */
export interface DrawFlowState {
  /** `null` until the first draw arrives. */
  readonly arrangement: DrawArrangement | null;
  readonly locks: readonly DrawLock[];
  readonly selection: MemberId | null;
  readonly mode: DrawMode;
  readonly notice: DrawNotice | null;
  readonly sheet: DrawSheet;
  readonly preGame: PreGameChoices;
  /**
   * The teams on screen were drawn while some confirmed had no checked note (E6.12, criterion 69): only this
   * mark lives here; how many are pending is always read from the cache of the notes. Cleared by each draw.
   */
  readonly drawnWithPendingNotes: boolean;
}

/** "Montar times" (draw off, question 72). */
export type ManualTeamsAction =
  /**
   * "Montar times" (draw off): the teams by arrival, kept from the first edit on. Until then the screen
   * derives them from the round, so a late confirmation still joins them.
   */
  | { readonly type: "teams-built"; readonly arrangement: DrawArrangement }
  /** "Montar de novo": back to the teams by arrival, derived from the round again. */
  | { readonly type: "teams-reset" };

export type DrawFlowAction =
  | { readonly type: "drawn"; readonly answer: DrawTeamsAnswer }
  | ManualTeamsAction
  | { readonly type: "player-tapped"; readonly memberId: MemberId }
  | { readonly type: "swap-mode-chosen" }
  | { readonly type: "lock-mode-chosen" }
  /** "Destravar" of the selected member: every lock of it goes. */
  | { readonly type: "unlock-chosen" }
  | { readonly type: "selection-cleared" }
  /** A lock across teams asked for a new draw that the server refused: the lock goes back out. */
  | { readonly type: "lock-undone"; readonly lock: DrawLock }
  /** A new draw was asked offline: it is refused here, with a local notice. */
  | { readonly type: "offline-refused" }
  /** The drawn teams show while K > 0 notes wait (criterion 69). */
  | { readonly type: "pending-notes-shown" }
  | PreGameAction;

export const initialDrawFlowState: DrawFlowState = {
  arrangement: null,
  locks: [],
  selection: null,
  mode: "swap",
  notice: null,
  sheet: "none",
  preGame: initialPreGameChoices,
  drawnWithPendingNotes: false,
};

/** The server honours the `together` locks: any that came apart (someone left) is dropped. */
function drawn(state: DrawFlowState, answer: DrawTeamsAnswer): DrawFlowState {
  const arrangement = arrangementOf(answer);
  return {
    ...state,
    arrangement,
    locks: state.locks.filter((lock) => sameTeam(arrangement, lock)),
    selection: null,
    notice: null,
    drawnWithPendingNotes: false,
  };
}

function secondTap(
  state: DrawFlowState,
  arrangement: DrawArrangement,
  pair: DrawLock,
): DrawFlowState {
  const outcome =
    state.mode === "swap"
      ? swapOutcome(arrangement, state.locks, pair)
      : lockOutcome(arrangement, state.locks, pair);
  // One "Travar dupla" locks one pair: the next names swap again.
  return { ...state, ...outcome, selection: null, mode: "swap" };
}

function playerTapped(state: DrawFlowState, memberId: MemberId): DrawFlowState {
  const { arrangement, selection } = state;
  if (arrangement === null || placeOf(arrangement, memberId) === null) return state;
  if (selection === null) return { ...state, selection: memberId, notice: null };
  if (selection === memberId) return { ...state, selection: null, notice: null };
  return secondTap(state, arrangement, { first: selection, second: memberId });
}

function unlockChosen(state: DrawFlowState): DrawFlowState {
  if (state.selection === null) return state;
  return {
    ...state,
    locks: unlockMember(state.locks, state.selection),
    selection: null,
    mode: "swap",
    notice: null,
  };
}

/** "Montar times": keep the teams by arrival once, or go back to them (question 72). */
function isManualTeamsAction(action: DrawFlowAction): action is ManualTeamsAction {
  return action.type === "teams-built" || action.type === "teams-reset";
}

function manualTeams(state: DrawFlowState, action: ManualTeamsAction): DrawFlowState {
  const cleared = { ...state, locks: [], selection: null, notice: null };
  if (action.type === "teams-reset") return { ...cleared, arrangement: null };
  return state.arrangement === null ? { ...cleared, arrangement: action.arrangement } : state;
}

type TapAction = Extract<
  DrawFlowAction,
  {
    type:
      | "player-tapped"
      | "swap-mode-chosen"
      | "lock-mode-chosen"
      | "unlock-chosen"
      | "selection-cleared"
      | "lock-undone";
  }
>;

const TAP_ACTION_TYPES: readonly DrawFlowAction["type"][] = [
  "player-tapped",
  "swap-mode-chosen",
  "lock-mode-chosen",
  "unlock-chosen",
  "selection-cleared",
  "lock-undone",
];

/** The swaps and locks: the taps on names and the mode buttons. */
function isTapAction(action: DrawFlowAction): action is TapAction {
  return TAP_ACTION_TYPES.includes(action.type);
}

function tapReducer(state: DrawFlowState, action: TapAction): DrawFlowState {
  switch (action.type) {
    case "player-tapped":
      return playerTapped(state, action.memberId);
    case "swap-mode-chosen":
      return { ...state, mode: "swap", notice: null };
    case "lock-mode-chosen":
      return { ...state, mode: "lock", notice: null };
    case "unlock-chosen":
      return unlockChosen(state);
    case "selection-cleared":
      return { ...state, selection: null, notice: null };
    case "lock-undone":
      return { ...state, locks: state.locks.filter((lock) => !sameLock(lock, action.lock)) };
  }
}

export function drawFlowReducer(state: DrawFlowState, action: DrawFlowAction): DrawFlowState {
  if (isPreGameAction(action)) return preGameReducer(state, action);
  if (isManualTeamsAction(action)) return manualTeams(state, action);
  if (isTapAction(action)) return tapReducer(state, action);
  switch (action.type) {
    case "drawn":
      return drawn(state, action.answer);
    case "offline-refused":
      return { ...state, notice: { kind: "offline" } };
    case "pending-notes-shown":
      return state.arrangement === null ? state : { ...state, drawnWithPendingNotes: true };
  }
}

/** The lock the last tap added across two teams: it needs a new draw with the locks (D3, D5). */
export function lockAcrossTeams(before: DrawFlowState, after: DrawFlowState): DrawLock | null {
  if (after.arrangement === null || after.locks.length <= before.locks.length) return null;
  const added = after.locks.find((lock) => !before.locks.includes(lock));
  return added === undefined || sameTeam(after.arrangement, added) ? null : added;
}
