import type { DependencyList, EffectCallback } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { createFakeBackPress, type FakeBackPress } from "../../../adapters/fake-back-press";
import { createFakeKeyboardVisibility } from "../../../adapters/fake-keyboard-visibility";
import {
  initialTourState,
  tourReducer,
  type TourAction,
  type TourState,
} from "../model/tour.reducer";
import type { TourRecord } from "../model/tour-steps";
import type { TourMemory } from "../ports/tour-memory";
import { TourProvider } from "./TourProvider";

interface Harness {
  state: TourState;
  dispatch: ReturnType<typeof vi.fn>;
  backPress: FakeBackPress;
  memory: TourMemory;
  saved: TourRecord[];
  effects: EffectCallback[];
  written: { current: unknown };
}

const harness = vi.hoisted<Harness>(() => ({
  state: undefined as unknown as TourState,
  dispatch: undefined as unknown as ReturnType<typeof vi.fn>,
  backPress: undefined as unknown as FakeBackPress,
  memory: undefined as unknown as TourMemory,
  saved: [],
  effects: [],
  written: { current: null },
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useReducer: () => [harness.state, harness.dispatch],
  useState: (initial: unknown) => [
    typeof initial === "function" ? (initial as () => unknown)() : initial,
    vi.fn(),
  ],
  useMemo: (make: () => unknown, _deps: DependencyList) => make(),
  useCallback: (callback: unknown, _deps: DependencyList) => callback,
  useRef: () => harness.written,
  useEffect: (run: EffectCallback, _deps?: DependencyList) => {
    harness.effects.push(run);
  },
}));
vi.mock("react-native", () => ({
  View: "View",
  useWindowDimensions: () => ({ width: 360, height: 640 }),
}));
vi.mock("../../../services/services-context", () => ({
  useServices: () => ({
    tourMemory: harness.memory,
    backPress: harness.backPress,
    keyboard: createFakeKeyboardVisibility(),
  }),
}));
vi.mock("./TourOverlay", () => ({ TourOverlay: "TourOverlay" }));

const INSIDE = { x: 20, y: 300, width: 200, height: 48 };
const FRESH: TourAction = { type: "loaded", record: { v: 1, done: [], skipped: false } };

function stateWith(actions: readonly TourAction[]): TourState {
  return actions.reduce<TourState>(tourReducer, initialTourState);
}

function mount(): void {
  harness.effects = [];
  TourProvider({ children: "the app" });
  for (const run of harness.effects) run();
}

describe("TourProvider", () => {
  beforeEach(() => {
    harness.dispatch = vi.fn();
    harness.backPress = createFakeBackPress();
    harness.saved = [];
    harness.written = { current: null };
    harness.memory = {
      load: () => new Promise(() => undefined),
      save: (record) => {
        harness.saved.push(record);
        return Promise.resolve();
      },
    };
  });

  test("with a step on show, back finishes that step and takes the press", () => {
    harness.state = stateWith([FRESH, { type: "targetShown", step: "invite", rect: INSIDE }]);
    mount();
    expect(harness.backPress.press()).toBe(true);
    expect(harness.dispatch).toHaveBeenCalledWith({ type: "stepDone", step: "invite" });
  });

  test("with no step on show, the provider leaves the press to the router", () => {
    harness.state = stateWith([FRESH]);
    mount();
    expect(harness.backPress.press()).toBe(false);
    expect(harness.dispatch).not.toHaveBeenCalled();
  });

  test("the record is written when it changes, not when it was just read", () => {
    harness.state = stateWith([FRESH]);
    mount();
    expect(harness.saved).toHaveLength(0);
    harness.state = stateWith([FRESH, { type: "skipped" }]);
    mount();
    expect(harness.saved).toEqual([{ v: 1, done: [], skipped: true }]);
  });
});
