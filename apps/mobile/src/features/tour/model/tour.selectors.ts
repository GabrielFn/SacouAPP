import type { MyGroup } from "../../../services/api/sacou-api";
import { organizes } from "../../groups/model/groups-list.selectors";
import type { GroupsViewState } from "../../groups/model/groups-view-state";
import { isTourClosed, type TourState } from "./tour.reducer";
import {
  TOUR_LENGTH,
  TOUR_STEPS,
  type TargetRect,
  type TourWording,
  type TourStepId,
  type WindowSize,
} from "./tour-steps";

export interface CurrentStep {
  readonly step: TourStepId;
  readonly rect: TargetRect;
  /** The other wording of the balloon, when the button has another name. */
  readonly wording?: TourWording;
  /** The fixed position of the step, 1 to 5, whatever was done before. */
  readonly number: number;
  readonly total: number;
}

export interface TourView {
  readonly window: WindowSize;
  readonly keyboardOpen: boolean;
}

function fitsInside(rect: TargetRect, window: WindowSize): boolean {
  return (
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.x + rect.width <= window.width &&
    rect.y + rect.height <= window.height
  );
}

/**
 * The step that shows now, or `null`: the first step not done that has a button on the screen, whole
 * inside the window. Derived on each read; the step of the moment is never stored (frontend.md, rule 1).
 */
export function currentStep(state: TourState, view: TourView): CurrentStep | null {
  const { progress } = state;
  if (progress.kind !== "ready" || !progress.known || isTourClosed(state)) return null;
  if (view.keyboardOpen || view.window.width > view.window.height) return null;
  for (const step of TOUR_STEPS) {
    const target = state.targets[step];
    if (progress.done.includes(step) || target === undefined) continue;
    if (!fitsInside(target.rect, view.window)) return null;
    return {
      step,
      rect: target.rect,
      wording: target.wording,
      number: TOUR_STEPS.indexOf(step) + 1,
      total: TOUR_LENGTH,
    };
  }
  return null;
}

/** How many groups the home knows, or `null` while it does not (loading, error, no connection). */
export function homeGroupCount(state: GroupsViewState): number | null {
  switch (state.kind) {
    case "empty":
      return 0;
    case "list":
      return state.groups.length;
    default:
      return null;
  }
}

/** Where step 1 points on the home: the "+" of the header once there are groups, the empty-state button before. */
export function homeCreateGroupTarget(state: GroupsViewState): "plus" | "emptyButton" | "none" {
  if (state.kind === "empty") return "emptyButton";
  if (state.kind === "list" && homeTourEligible(state.groups)) return "plus";
  return "none";
}

/** The first step shows on the home with no group (new account) or with at least one the person organizes. */
export function homeTourEligible(groups: readonly MyGroup[]): boolean {
  return groups.length === 0 || groups.some((group) => organizes(group.role));
}
