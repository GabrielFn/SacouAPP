import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import type { MyMatch } from "../../../services/api/sacou-api";
import { createScaledTokens } from "../../../theme/scale";
import { accessibilityFloors } from "../../../theme/tokens.data";
import { matchLineOf, type MatchesSectionModel } from "../model/match-history";
import { LockedMatchRow, MatchLineRow, MatchRow } from "./MatchRow";
import { MatchesSectionBody } from "./MyMatchesSection";

const BUTTON = vi.hoisted(() => function Button() {});
const LOCK = vi.hoisted(() => function LockIcon() {});
const CHEVRON = vi.hoisted(() => function ChevronRightIcon() {});
const PUSH = vi.hoisted(() => vi.fn());
const TOKENS = vi.hoisted(() => ({
  spacing: {},
  borderWidths: {},
  radii: {},
  sizes: { settingRowMin: "row-min" },
}));

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("expo-router", () => ({ useRouter: () => ({ push: PUSH }) }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: TOKENS }),
}));
vi.mock("../../../ui/Button", () => ({ Button: BUTTON }));
vi.mock("../../../ui/Text", () => ({ Text: "Text" }));
vi.mock("../../../ui/Icons", () => ({ LockIcon: LOCK, ChevronRightIcon: CHEVRON }));
vi.mock("../hooks/use-my-matches", () => ({ useMyMatches: () => ({}) }));

type Props = {
  readonly children?: ReactNode;
  readonly label?: string;
  readonly line?: unknown;
  readonly trailing?: ReactNode;
  readonly style?: { readonly minHeight?: unknown };
  readonly onPress?: () => void;
  readonly accessibilityRole?: string;
};

function render(node: ReactNode): ReactNode {
  if (Array.isArray(node)) return node.map((child: ReactNode) => render(child));
  if (!isValidElement(node)) return node;
  const element = node as ReactElement<Props>;
  if (
    typeof element.type === "function" &&
    element.type !== BUTTON &&
    element.type !== LOCK &&
    element.type !== CHEVRON
  ) {
    return render((element.type as (props: Props) => ReactNode)(element.props));
  }
  return { ...element, props: { ...element.props, children: render(element.props.children) } };
}

function elementsOf(node: ReactNode, type: unknown): readonly Props[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => elementsOf(child, type));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Props>;
  return [
    ...(element.type === type ? [element.props] : []),
    ...elementsOf(element.props.children, type),
  ];
}

const MATCH: MyMatch = {
  groupId: "g1",
  groupName: "Racha de terça",
  roundId: "r1",
  matchId: "m1",
  startsAt: "2026-11-24T23:00:00Z",
  localDate: "2026-11-24",
  side: "a",
  pointsFor: 15,
  pointsAgainst: 12,
  result: "win",
  onCourt: true,
  plusMinus: null,
  canOpen: true,
};

function section(hasMore: boolean): MatchesSectionModel {
  return { lines: [matchLineOf(MATCH)], hasMore };
}

describe("'Suas partidas' on the 'Eu' tab (R105, criteria 1 and 5)", () => {
  test("'Ver todas' only past ten, and it opens the screen", () => {
    const onSeeAll = vi.fn();
    const withMore = elementsOf(
      render(MatchesSectionBody({ section: section(true), onSeeAll })),
      BUTTON,
    );
    expect(withMore.map((props) => props.label)).toEqual(["Ver todas"]);
    const without = elementsOf(
      render(MatchesSectionBody({ section: section(false), onSeeAll })),
      BUTTON,
    );
    expect(without).toEqual([]);
  });

  test("the line of a group the person left is the locked variant, with a lock", () => {
    const locked = matchLineOf({ ...MATCH, groupName: null, canOpen: false });
    expect(isValidElement(MatchLineRow({ line: locked, last: true }))).toBe(true);
    expect((MatchLineRow({ line: locked, last: true }) as ReactElement).type).toBe(LockedMatchRow);
    expect((MatchLineRow({ line: matchLineOf(MATCH), last: true }) as ReactElement).type).toBe(
      MatchRow,
    );
    expect(elementsOf(render(LockedMatchRow({ line: locked, last: true })), LOCK)).toHaveLength(1);
    expect(elementsOf(render(MatchRow({ line: matchLineOf(MATCH), last: true })), LOCK)).toEqual(
      [],
    );
  });

  test("the line of a group the person is in has an arrow and opens screen Partida (R105 S2)", () => {
    const rendered = render(MatchRow({ line: matchLineOf(MATCH), last: true }));
    expect(elementsOf(rendered, CHEVRON)).toHaveLength(1);
    const [button] = elementsOf(rendered, "Pressable");
    expect(button?.accessibilityRole).toBe("button");
    button?.onPress?.();
    expect(PUSH).toHaveBeenCalledWith({
      pathname: "/groups/[groupId]/rounds/[roundId]/matches/[matchId]",
      params: { groupId: "g1", roundId: "r1", matchId: "m1" },
    });
    expect(
      elementsOf(
        render(LockedMatchRow({ line: matchLineOf({ ...MATCH, canOpen: false }), last: true })),
        "Pressable",
      ),
    ).toEqual([]);
  });

  test("a row is never shorter than the touch floor, at three widths", () => {
    const [frame] = elementsOf(render(MatchRow({ line: matchLineOf(MATCH), last: true })), "View");
    expect(frame?.style?.minHeight).toBe("row-min");
    for (const windowWidth of [320, 390, 600]) {
      const { sizes } = createScaledTokens({ windowWidth, fontScale: 1 });
      expect(sizes.settingRowMin).toBeGreaterThanOrEqual(accessibilityFloors.touchTarget);
    }
  });
});
