import { describe, expect, test } from "vitest";

import {
  initialTourState,
  isTourClosed,
  toRecord,
  tourReducer,
  type TourAction,
  type TourState,
} from "./tour.reducer";
import { TOUR_STEPS, type TargetRect } from "./tour-steps";

const RECT: TargetRect = { x: 10, y: 20, width: 100, height: 48 };

function run(actions: readonly TourAction[], from: TourState = initialTourState): TourState {
  return actions.reduce(tourReducer, from);
}

const FRESH = run([{ type: "loaded", record: null }]);

describe("tourReducer", () => {
  test("starts loading and stays quiet until the record is read", () => {
    expect(initialTourState.progress.kind).toBe("loading");
    expect(toRecord(initialTourState)).toBeNull();
    expect(run([{ type: "stepDone", step: "createGroup" }]).progress.kind).toBe("loading");
  });

  test("loaded without a record is ready but not yet known", () => {
    expect(FRESH.progress).toEqual({ kind: "ready", done: [], skipped: false, known: false });
  });

  test("loaded with a record is known and keeps what was done", () => {
    const state = run([
      { type: "loaded", record: { v: 1, done: ["createGroup"], skipped: false } },
    ]);
    expect(state.progress).toEqual({
      kind: "ready",
      done: ["createGroup"],
      skipped: false,
      known: true,
    });
  });

  test("a failed read closes the tour", () => {
    const state = run([{ type: "loadFailed" }]);
    expect(isTourClosed(state)).toBe(true);
  });

  test("the first home with no group is a new account", () => {
    const state = run([{ type: "firstHome", groupCount: 0 }], FRESH);
    expect(state.progress).toEqual({ kind: "ready", done: [], skipped: false, known: true });
  });

  test("the first home with a group is a veteran, closed and written as skipped", () => {
    const state = run([{ type: "firstHome", groupCount: 1 }], FRESH);
    expect(isTourClosed(state)).toBe(true);
    expect(toRecord(state)).toEqual({ v: 1, done: [], skipped: true });
  });

  test("the home never reclassifies an account that is already known", () => {
    const known = run([{ type: "firstHome", groupCount: 0 }], FRESH);
    expect(run([{ type: "firstHome", groupCount: 3 }], known)).toBe(known);
  });

  test("stepDone adds the step once", () => {
    const state = run(
      [
        { type: "stepDone", step: "createGroup" },
        { type: "stepDone", step: "createGroup" },
      ],
      FRESH,
    );
    expect(toRecord(state)?.done).toEqual(["createGroup"]);
    expect(toRecord(state)?.skipped).toBe(false);
  });

  test("skipped closes the tour even after every step was done", () => {
    const done = run(
      TOUR_STEPS.map((step): TourAction => ({ type: "stepDone", step })),
      FRESH,
    );
    expect(isTourClosed(done)).toBe(true);
    expect(toRecord(run([{ type: "skipped" }], done))?.skipped).toBe(true);
  });

  test("the five steps done close the tour", () => {
    const four = run(
      TOUR_STEPS.slice(0, 4).map((step): TourAction => ({ type: "stepDone", step })),
      FRESH,
    );
    expect(isTourClosed(four)).toBe(false);
    expect(isTourClosed(run([{ type: "stepDone", step: "court" }], four))).toBe(true);
  });

  test("restarted clears done and skipped", () => {
    const state = run(
      [{ type: "stepDone", step: "invite" }, { type: "skipped" }, { type: "restarted" }],
      FRESH,
    );
    expect(toRecord(state)).toEqual({ v: 1, done: [], skipped: false });
    expect(state.progress).toMatchObject({ known: true });
  });

  test("targets are kept by step and a same rect changes nothing", () => {
    const shown = run([{ type: "targetShown", step: "invite", rect: RECT }]);
    expect(shown.targets.invite).toEqual({ rect: RECT });
    expect(run([{ type: "targetShown", step: "invite", rect: { ...RECT } }], shown)).toBe(shown);
    const moved = run([{ type: "targetShown", step: "invite", rect: { ...RECT, y: 30 } }], shown);
    expect(moved.targets.invite?.rect.y).toBe(30);
  });

  test("targetHidden removes only that step and tolerates a step without target", () => {
    const shown = run([
      { type: "targetShown", step: "invite", rect: RECT },
      { type: "targetShown", step: "newRound", rect: RECT },
    ]);
    const hidden = run([{ type: "targetHidden", step: "invite" }], shown);
    expect(Object.keys(hidden.targets)).toEqual(["newRound"]);
    expect(run([{ type: "targetHidden", step: "draw" }], hidden)).toBe(hidden);
  });
});
