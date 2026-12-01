/** The five steps of the admin tour, in the order a new organizer meets them (E6.13). The ids are stored on the phone. */
export const TOUR_STEPS = ["createGroup", "invite", "newRound", "draw", "court"] as const;

export type TourStepId = (typeof TOUR_STEPS)[number];

export const TOUR_LENGTH = TOUR_STEPS.length;

export function isTourStepId(value: unknown): value is TourStepId {
  return TOUR_STEPS.some((step) => step === value);
}

/** The other wording of a step; `undefined` is the usual one. */
export type TourWording = "manual";

/** The position of a step's button on the window, measured by `measureInWindow`. */
export interface TargetRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** What the tour knows of a step button: where it is, and the other wording of its balloon when the button has another name (the draw off). */
export interface TourTargetInfo {
  readonly rect: TargetRect;
  readonly wording?: TourWording;
}

export interface WindowSize {
  readonly width: number;
  readonly height: number;
}

/** The version of the record on the phone; another one is read as a closed tour. */
export const TOUR_RECORD_VERSION = 1;

/** What is kept on the phone (door 1 of the plan): only step ids and a boolean, nothing personal. */
export interface TourRecord {
  readonly v: typeof TOUR_RECORD_VERSION;
  readonly done: readonly TourStepId[];
  readonly skipped: boolean;
}
