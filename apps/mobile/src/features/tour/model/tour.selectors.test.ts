import { describe, expect, test } from "vitest";

import type { MyGroup } from "../../../services/api/sacou-api";
import { tourReducer, type TourAction, type TourState } from "./tour.reducer";
import { currentStep, homeGroupCount, homeTourEligible, type TourView } from "./tour.selectors";
import type { TargetRect } from "./tour-steps";

const VIEW: TourView = { window: { width: 390, height: 844 }, keyboardOpen: false };
const INSIDE: TargetRect = { x: 20, y: 300, width: 200, height: 48 };

function run(actions: readonly TourAction[]): TourState {
  return actions.reduce(tourReducer, {
    progress: { kind: "loading" },
    targets: {},
  } as TourState);
}

const READY: readonly TourAction[] = [
  { type: "loaded", record: { v: 1, done: [], skipped: false } },
];

function group(role: MyGroup["role"]): MyGroup {
  return { groupId: "g", name: "Racha", role } as MyGroup;
}

describe("currentStep", () => {
  test("is the first step not done that has a target, with its fixed number", () => {
    const state = run([
      ...READY,
      { type: "targetShown", step: "invite", rect: INSIDE },
      { type: "targetShown", step: "newRound", rect: INSIDE },
    ]);
    expect(currentStep(state, VIEW)).toMatchObject({ step: "invite", number: 2, total: 5 });
  });

  test("goes to the next step once the first is done", () => {
    const state = run([
      ...READY,
      { type: "targetShown", step: "invite", rect: INSIDE },
      { type: "targetShown", step: "newRound", rect: INSIDE },
      { type: "stepDone", step: "invite" },
    ]);
    expect(currentStep(state, VIEW)?.step).toBe("newRound");
  });

  test("skips a step without target (a build with no invite base)", () => {
    const state = run([...READY, { type: "targetShown", step: "newRound", rect: INSIDE }]);
    expect(currentStep(state, VIEW)).toMatchObject({ step: "newRound", number: 3 });
  });

  test("is null while loading, skipped, or not yet told apart from a veteran", () => {
    const shown: TourAction = { type: "targetShown", step: "createGroup", rect: INSIDE };
    expect(currentStep(run([shown]), VIEW)).toBeNull();
    expect(currentStep(run([...READY, { type: "skipped" }, shown]), VIEW)).toBeNull();
    expect(currentStep(run([{ type: "loaded", record: null }, shown]), VIEW)).toBeNull();
    expect(
      currentStep(
        run([{ type: "loaded", record: null }, { type: "firstHome", groupCount: 0 }, shown]),
        VIEW,
      ),
    ).toMatchObject({ step: "createGroup", number: 1 });
  });

  test("is null for a veteran of the first home", () => {
    const state = run([
      { type: "loaded", record: null },
      { type: "firstHome", groupCount: 2 },
      { type: "targetShown", step: "createGroup", rect: INSIDE },
    ]);
    expect(currentStep(state, VIEW)).toBeNull();
  });

  test("is null with the keyboard open or the window wider than tall", () => {
    const state = run([...READY, { type: "targetShown", step: "invite", rect: INSIDE }]);
    expect(currentStep(state, { ...VIEW, keyboardOpen: true })).toBeNull();
    expect(currentStep(state, { ...VIEW, window: { width: 844, height: 390 } })).toBeNull();
  });

  test("is null when the target is not whole inside the window", () => {
    const below: TargetRect = { ...INSIDE, y: VIEW.window.height - 10 };
    const above: TargetRect = { ...INSIDE, y: -4 };
    expect(
      currentStep(run([...READY, { type: "targetShown", step: "invite", rect: below }]), VIEW),
    ).toBeNull();
    expect(
      currentStep(run([...READY, { type: "targetShown", step: "invite", rect: above }]), VIEW),
    ).toBeNull();
  });
});

describe("homeTourEligible", () => {
  test("no group, or an organized one, shows the first step", () => {
    expect(homeTourEligible([])).toBe(true);
    expect(homeTourEligible([group("player"), group("admin")])).toBe(true);
    expect(homeTourEligible([group("coAdmin")])).toBe(true);
  });

  test("groups only as player or scorekeeper do not", () => {
    expect(homeTourEligible([group("player"), group("scorekeeper")])).toBe(false);
  });
});

describe("homeGroupCount", () => {
  test("only an answered list tells how many groups", () => {
    expect(homeGroupCount({ kind: "empty" })).toBe(0);
    expect(homeGroupCount({ kind: "list", groups: [group("admin")] })).toBe(1);
    expect(homeGroupCount({ kind: "loading" })).toBeNull();
  });
});
