import {
  TOUR_LENGTH,
  TOUR_RECORD_VERSION,
  type TargetRect,
  type TourTargetInfo,
  type TourWording,
  type TourRecord,
  type TourStepId,
} from "./tour-steps";

export type TourProgress =
  | { readonly kind: "loading" }
  | {
      readonly kind: "ready";
      readonly done: readonly TourStepId[];
      readonly skipped: boolean;
      /** Whether the home already told a new account from one that used the app before the tour. */
      readonly known: boolean;
    };

export interface TourState {
  readonly progress: TourProgress;
  /** Where each step's button is now; only what is on a focused screen. */
  readonly targets: Readonly<Partial<Record<TourStepId, TourTargetInfo>>>;
}

export type TourAction =
  | { readonly type: "loaded"; readonly record: TourRecord | null }
  | { readonly type: "loadFailed" }
  | { readonly type: "firstHome"; readonly groupCount: number }
  | {
      readonly type: "targetShown";
      readonly step: TourStepId;
      readonly rect: TargetRect;
      readonly wording?: TourWording;
    }
  | { readonly type: "targetHidden"; readonly step: TourStepId }
  | { readonly type: "stepDone"; readonly step: TourStepId }
  | { readonly type: "skipped" }
  | { readonly type: "restarted" };

export const initialTourState: TourState = { progress: { kind: "loading" }, targets: {} };

function sameRect(a: TargetRect, b: TargetRect): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

function sameTarget(a: TourTargetInfo, b: TourTargetInfo): boolean {
  return a.wording === b.wording && sameRect(a.rect, b.rect);
}

function withProgress(state: TourState, progress: TourProgress): TourState {
  return { ...state, progress };
}

function reduceLoaded(state: TourState, record: TourRecord | null): TourState {
  if (record === null) {
    return withProgress(state, { kind: "ready", done: [], skipped: false, known: false });
  }
  return withProgress(state, {
    kind: "ready",
    done: record.done,
    skipped: record.skipped,
    known: true,
  });
}

/** With no record, a home with groups is an account from before the tour: closed, never interrupted. */
function reduceFirstHome(state: TourState, groupCount: number): TourState {
  const { progress } = state;
  if (progress.kind !== "ready" || progress.known) return state;
  return withProgress(state, { ...progress, known: true, skipped: groupCount > 0 });
}

function reduceTargetShown(state: TourState, step: TourStepId, target: TourTargetInfo): TourState {
  const current = state.targets[step];
  if (current !== undefined && sameTarget(current, target)) return state;
  return { ...state, targets: { ...state.targets, [step]: target } };
}

function reduceTargetHidden(state: TourState, step: TourStepId): TourState {
  if (state.targets[step] === undefined) return state;
  const kept = Object.entries(state.targets).filter(([id]) => id !== step);
  return { ...state, targets: Object.fromEntries(kept) };
}

function reduceStepDone(state: TourState, step: TourStepId): TourState {
  const { progress } = state;
  if (progress.kind !== "ready" || progress.done.includes(step)) return state;
  return withProgress(state, { ...progress, done: [...progress.done, step] });
}

function reduceSkipped(state: TourState): TourState {
  const { progress } = state;
  if (progress.kind !== "ready" || progress.skipped) return state;
  return withProgress(state, { ...progress, skipped: true });
}

function reduceRestarted(state: TourState): TourState {
  return withProgress(state, { kind: "ready", done: [], skipped: false, known: true });
}

/** The progress of the tour and where its targets are; pure, so the phone's memory is written outside it. */
export function tourReducer(state: TourState, action: TourAction): TourState {
  switch (action.type) {
    case "loaded":
      return reduceLoaded(state, action.record);
    case "loadFailed":
      return withProgress(state, { kind: "ready", done: [], skipped: true, known: true });
    case "firstHome":
      return reduceFirstHome(state, action.groupCount);
    case "targetShown":
      return reduceTargetShown(state, action.step, { rect: action.rect, wording: action.wording });
    case "targetHidden":
      return reduceTargetHidden(state, action.step);
    case "stepDone":
      return reduceStepDone(state, action.step);
    case "skipped":
      return reduceSkipped(state);
    case "restarted":
      return reduceRestarted(state);
  }
}

/** What is written on the phone; `null` while the record is still being read. */
export function toRecord(state: TourState): TourRecord | null {
  const { progress } = state;
  if (progress.kind !== "ready") return null;
  return { v: TOUR_RECORD_VERSION, done: progress.done, skipped: progress.skipped };
}

/** Every step done closes the tour for good, as "Pular" does. */
export function isTourClosed(state: TourState): boolean {
  const { progress } = state;
  if (progress.kind !== "ready") return false;
  return progress.skipped || progress.done.length >= TOUR_LENGTH;
}

export function sameRecord(a: TourRecord, b: TourRecord): boolean {
  return a.skipped === b.skipped && a.done.length === b.done.length;
}
