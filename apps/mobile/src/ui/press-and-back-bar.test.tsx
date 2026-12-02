import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { createScaledTokens } from "../theme/scale";
import { BackBar, TITLE_FITS_ROW, TITLE_MAX_LINES } from "./BackBar";
import { PressableScale, scaleOf } from "./PressableScale";

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("expo-router", () => ({ useRouter: () => ({ canGoBack: () => true, back: vi.fn() }) }));
vi.mock("../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: createScaledTokens({ windowWidth: 320, fontScale: 1 }) }),
}));
vi.mock("./Icons", () => ({ BackIcon: "BackIcon" }));
vi.mock("./IconButton", () => ({ IconButton: "IconButton" }));
vi.mock("./Text", () => ({ Text: "Text" }));

interface NodeProps {
  readonly numberOfLines?: number;
  readonly style?: unknown;
  readonly children?: ReactNode;
}

function find(node: ReactNode, type: string): readonly NodeProps[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => find(child, type));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  const own = element.type === type ? [element.props] : [];
  return [...own, ...find(element.props.children, type)];
}

describe("press scale", () => {
  test("a control shrinks to 0.97 and a card to 0.98 while pressed", () => {
    expect(scaleOf("control", true, false)).toBe(0.97);
    expect(scaleOf("card", true, false)).toBe(0.98);
  });

  test("it is 1 when released, and 1 when off even while the finger is on it", () => {
    expect(scaleOf("control", false, false)).toBe(1);
    expect(scaleOf("control", true, true)).toBe(1);
  });

  test("the press style carries the scale and the touch stays valid up to spacing.l away", () => {
    const element = PressableScale({ children: "x", style: { flex: 1 } });
    const props = element.props as {
      pressRetentionOffset: number;
      style: (state: { pressed: boolean }) => unknown;
    };
    expect(props.pressRetentionOffset).toBe(
      createScaledTokens({ windowWidth: 320, fontScale: 1 }).spacing.l,
    );
    expect(props.style({ pressed: true })).toEqual([{ flex: 1 }, { transform: [{ scale: 0.97 }] }]);
  });
});

describe("BackBar with a 60 character title", () => {
  const title = "Racha da turma do predio azul com nome muito comprido mesmo!!";

  test.each(["heading", "label"] as const)("the %s look breaks in 2 lines and shrinks", (look) => {
    expect(title).toHaveLength(61);
    const [text] = find(BackBar({ title, fallbackHref: "/", look }), "Text");
    expect(text?.numberOfLines).toBe(TITLE_MAX_LINES);
    expect(TITLE_MAX_LINES).toBe(2);
    expect(text?.style).toBe(TITLE_FITS_ROW);
    expect(TITLE_FITS_ROW.flexShrink).toBe(1);
  });
});
