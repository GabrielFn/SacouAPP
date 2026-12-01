import type { DependencyList, EffectCallback, ReactElement, ReactNode } from "react";
import { isValidElement } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import {
  createFakeScreenReaderFocus,
  type FakeScreenReaderFocus,
} from "../../../adapters/fake-screen-reader-focus";
import { createScaledTokens } from "../../../theme/scale";
import type { CurrentStep } from "../model/tour.selectors";
import { stripsAround, TourOverlay } from "./TourOverlay";

interface Harness {
  current: CurrentStep | null;
  focus: FakeScreenReaderFocus;
  effects: EffectCallback[];
  refs: { current: unknown }[];
}

const COUNTER_NODE = { name: "counter node" };

const harness = vi.hoisted<Harness>(() => ({
  current: null,
  focus: undefined as unknown as FakeScreenReaderFocus,
  effects: [],
  refs: [],
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial, vi.fn()],
  useRef: () => {
    const ref = { current: { name: "counter node" } as unknown };
    harness.refs.push(ref);
    return ref;
  },
  useEffect: (run: EffectCallback, _deps?: DependencyList) => {
    harness.effects.push(run);
  },
}));
vi.mock("react-native", () => ({
  View: "View",
  StyleSheet: { absoluteFill: {} },
  useWindowDimensions: () => ({ width: 360, height: 640 }),
}));
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({
    colors: { tourScrim: "#000", accent: "#0f0" },
    tokens: createScaledTokens({ windowWidth: 360, fontScale: 1 }),
  }),
}));
vi.mock("../../../services/services-context", () => ({
  useServices: () => ({ screenReaderFocus: harness.focus }),
}));
vi.mock("./tour-context", () => ({
  useTour: () => ({
    state: { current: harness.current, awaitingHome: false },
    actions: { next: vi.fn(), skip: vi.fn() },
    meta: { total: 5 },
  }),
}));
vi.mock("./TourBalloon", () => ({
  TourBalloon: {
    Frame: "Frame",
    Counter: "Counter",
    Title: "Title",
    Body: "Body",
    Actions: "Actions",
  },
}));

const STEP: CurrentStep = {
  step: "createGroup",
  number: 1,
  total: 5,
  rect: { x: 40, y: 300, width: 200, height: 48 },
};

interface NodeProps {
  readonly onStartShouldSetResponder?: () => boolean;
  readonly style?: { readonly backgroundColor?: string };
  readonly children?: ReactNode;
}

function holders(node: ReactNode): readonly NodeProps[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => holders(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  // A strip is a small pure component (no hooks): expand it to the View it draws.
  if (typeof element.type === "function") {
    return holders((element.type as (props: NodeProps) => ReactNode)(element.props));
  }
  const props = element.props;
  return [...(props.onStartShouldSetResponder ? [props] : []), ...holders(props.children)];
}

/** Renders the layer of the step once, like React would: its element, and its effects run. */
function renderLayer(): ReactElement {
  const overlay = TourOverlay() as ReactElement<{ current: CurrentStep }>;
  const layer = overlay.type as (props: { current: CurrentStep }) => ReactElement;
  harness.effects = [];
  harness.refs = [];
  const element = layer(overlay.props);
  for (const run of harness.effects) run();
  return element;
}

describe("TourOverlay", () => {
  beforeEach(() => {
    harness.current = STEP;
    harness.focus = createFakeScreenReaderFocus();
  });

  test("nothing shows while there is no step", () => {
    harness.current = null;
    expect(TourOverlay()).toBeNull();
  });

  test("the four dark strips and the four strips of the ring all hold the touch", () => {
    const held = holders(renderLayer());
    const dark = held.filter((strip) => strip.style?.backgroundColor === "#000");
    expect(dark).toHaveLength(4);
    expect(held).toHaveLength(8);
    expect(held.every((strip) => strip.onStartShouldSetResponder?.() === true)).toBe(true);
  });

  test("each step brings the screen reader to the counter", () => {
    renderLayer();
    expect(harness.focus.moved).toHaveLength(1);
    expect(harness.focus.moved[0]).toBe(harness.refs[0]?.current);
    expect(harness.focus.moved[0]).toEqual(COUNTER_NODE);
  });

  test("stripsAround covers the bounds except the hole", () => {
    const hole = { x: 40, y: 300, width: 200, height: 48 };
    const bounds = { x: 0, y: 0, width: 360, height: 640 };
    const area = (rect: { width: number; height: number }) => rect.width * rect.height;
    const covered = stripsAround(hole, bounds).reduce((sum, strip) => sum + area(strip), 0);
    expect(covered).toBe(area(bounds) - area(hole));
  });
});
