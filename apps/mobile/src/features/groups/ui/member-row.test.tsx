import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { sizes } from "../../../theme/tokens.data";
import { levelBadge } from "../model/member-levels";
import { memberRowModel } from "../model/members.selectors";
import { member } from "../model/members.test.fixture";
import { MemberRow } from "./MemberRow";

const MIN_TOUCH = 44;

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({
    colors: {},
    tokens: {
      spacing: {},
      sizes,
    },
  }),
}));
vi.mock("../../../ui/Text", () => ({ Text: () => null }));
vi.mock("../../../ui/Icons", () => ({ MoreIcon: () => null }));
vi.mock("./MemberLevelParts", () => ({ LevelBadge: () => null }));
vi.mock("./ListRowFrame", () => ({ ListRowFrame: () => null }));

interface PressableProps {
  readonly accessible?: boolean;
  readonly accessibilityLabel?: string;
  readonly onPress: () => void;
  readonly style?: { readonly minHeight?: number; readonly minWidth?: number };
  readonly children?: ReactNode;
}

function pressablesIn(node: ReactNode): readonly PressableProps[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => pressablesIn(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<PressableProps>;
  const own = element.type === "Pressable" ? [element.props] : [];
  return [...own, ...pressablesIn(element.props.children)];
}

/** The pressables of the row: the row is drawn by `ListRowFrame`, so look into its children. */
function pressablesOf(onOptions: (() => void) | null): readonly PressableProps[] {
  const model = memberRowModel(member("m", "player", { nickname: "Bia" }), 0);
  const frame = MemberRow({
    model,
    own: false,
    level: null,
    onLevel: () => undefined,
    onOptions,
  }) as ReactElement<{ children: ReactNode }>;
  return pressablesIn(frame.props.children);
}

describe("MemberRow: the whole row opens the options (E6.12, criterion 18)", () => {
  test("with options, the row is one button that opens 19c, like the dots", () => {
    const onOptions = vi.fn();
    const [row, dots] = pressablesOf(onOptions);
    expect(row?.accessibilityLabel).toBe("Opções de Bia");
    expect(row?.style?.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH);
    row?.onPress();
    dots?.onPress();
    expect(onOptions).toHaveBeenCalledTimes(2);
  });

  test("the dots are a hint: a target of at least 44 and no second button for the screen reader", () => {
    const [, dots] = pressablesOf(vi.fn());
    expect(dots?.accessible).toBe(false);
    expect(dots?.style?.minWidth).toBeGreaterThanOrEqual(MIN_TOUCH);
    expect(dots?.style?.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH);
  });

  test("without options, nothing in the row can be touched", () => {
    expect(pressablesOf(null)).toEqual([]);
  });

  test("the level keeps its own target apart from the row", () => {
    const model = memberRowModel(member("m", "player", { nickname: "Bia" }), 0);
    const onLevel = vi.fn();
    const frame = MemberRow({
      model,
      own: false,
      level: levelBadge("Bia", { kind: "none", reviewed: false }),
      onLevel,
      onOptions: vi.fn(),
    }) as ReactElement<{ children: ReactNode }>;
    const children = [frame.props.children].flat(2) as readonly ReactNode[];
    const badge = children.find(
      (child): child is ReactElement<{ onPress: () => void }> =>
        isValidElement(child) && typeof child.type === "function",
    );
    expect(badge?.props.onPress).toBe(onLevel);
  });
});
