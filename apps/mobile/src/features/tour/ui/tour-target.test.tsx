import type { DependencyList, EffectCallback, ReactElement } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import type { CurrentStep } from "../model/tour.selectors";
import type { TourContextValue } from "./tour-context";
import { isTap, TourTarget } from "./TourTarget";

interface Harness {
  focused: boolean;
  tour: TourContextValue;
  effects: EffectCallback[];
  deps: (DependencyList | undefined)[];
}

const harness = vi.hoisted<Harness>(() => ({
  focused: true,
  tour: undefined as unknown as TourContextValue,
  effects: [],
  deps: [],
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useRef: (initial: unknown) => ({ current: initial }),
  useCallback: (callback: unknown, _deps: DependencyList) => callback,
  useEffect: (run: EffectCallback, deps?: DependencyList) => {
    harness.deps.push(deps);
    harness.effects.push(run);
  },
}));
vi.mock("react-native", () => ({
  View: "View",
  useWindowDimensions: () => ({ width: 360, height: 640 }),
}));
vi.mock("expo-router", () => ({ useIsFocused: () => harness.focused }));
vi.mock("./tour-context", () => ({ useTour: () => harness.tour }));

const STEP = { step: "createGroup", number: 1, total: 5 } as CurrentStep;

function touch(x: number, y: number) {
  return { nativeEvent: { pageX: x, pageY: y } };
}

type Touch = ReturnType<typeof touch>;

interface FrameProps {
  onTouchStart: (event: Touch) => void;
  onTouchEnd: (event: Touch) => void;
}

function render(eligible = true): { frame: FrameProps; cleanups: (() => void)[] } {
  harness.effects = [];
  harness.deps = [];
  const element = TourTarget({
    step: "createGroup",
    eligible,
    children: null,
  }) as ReactElement<FrameProps>;
  const cleanups = harness.effects.flatMap((run) => {
    const undo = run();
    return typeof undo === "function" ? [undo] : [];
  });
  return { frame: element.props, cleanups };
}

describe("TourTarget", () => {
  beforeEach(() => {
    harness.focused = true;
    harness.tour = {
      state: { current: STEP, awaitingHome: false, scrollSettled: 0 },
      actions: {
        register: vi.fn(),
        unregister: vi.fn(),
        next: vi.fn(),
        skip: vi.fn(),
        restart: vi.fn(),
        homeLoaded: vi.fn(),
      },
      meta: { total: 5 },
    };
  });

  test("a tap on the lit button counts as Próximo", () => {
    const { frame } = render();
    frame.onTouchStart(touch(50, 50));
    frame.onTouchEnd(touch(52, 51));
    expect(harness.tour.actions.next).toHaveBeenCalledTimes(1);
  });

  test("a drag that lifts over the button does not count", () => {
    const { frame } = render();
    frame.onTouchStart(touch(50, 400));
    frame.onTouchEnd(touch(50, 50));
    expect(harness.tour.actions.next).not.toHaveBeenCalled();
  });

  test("a tap while another step is on show does not count", () => {
    harness.tour = {
      ...harness.tour,
      state: { current: { ...STEP, step: "invite" }, awaitingHome: false, scrollSettled: 0 },
    };
    const { frame } = render();
    frame.onTouchStart(touch(50, 50));
    frame.onTouchEnd(touch(50, 50));
    expect(harness.tour.actions.next).not.toHaveBeenCalled();
  });

  test("unmounting or losing focus unregisters the step", () => {
    const { cleanups } = render();
    expect(cleanups).toHaveLength(1);
    for (const undo of cleanups) undo();
    expect(harness.tour.actions.unregister).toHaveBeenCalledWith("createGroup");
  });

  test("without focus, or not eligible, the step is not registered at all", () => {
    harness.focused = false;
    expect(render().cleanups).toHaveLength(0);
    harness.focused = true;
    expect(render(false).cleanups).toHaveLength(0);
  });

  test("the measure effect restarts when a scroll comes to rest, and measures the button", () => {
    const measureInWindow = vi.fn();
    harness.tour = {
      ...harness.tour,
      state: { ...harness.tour.state, scrollSettled: 7 },
    };
    harness.effects = [];
    harness.deps = [];
    const element = TourTarget({
      step: "createGroup",
      eligible: true,
      children: null,
    }) as ReactElement<{ ref: { current: unknown } }>;
    element.props.ref.current = { measureInWindow };
    harness.effects.forEach((run) => run());
    const measuring = harness.deps.filter((deps) => deps?.includes(7));
    expect(measuring).toHaveLength(1);
    expect(measureInWindow).toHaveBeenCalledTimes(1);
  });

  test("isTap tells a tap from a drag", () => {
    expect(isTap({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(true);
    expect(isTap({ x: 0, y: 0 }, { x: 30, y: 0 })).toBe(false);
  });
});
