import type { ReactElement, ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import type { CourtEnd } from "../model/court-geometry";
import type { CourtLayout } from "../model/court-layout";
import { HalfCourt } from "./HalfCourt";

const FRAME = 3;

vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useMemo: (factory: () => unknown) => factory(),
}));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", Text: "Text" }));
vi.mock("react-native-svg", () => ({ default: "Svg", Line: "Line" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({
    tokens: { court: { borderWidths: { frame: 3 } }, borderWidths: { thick: 2 } },
  }),
}));
vi.mock("../model/team-markers", () => ({
  layoutTeamMarkers: () => [],
  squareOrigin: () => ({ x: 0, y: 0 }),
}));
vi.mock("./PlayerMarker", () => ({ PlayerMarker: () => null }));

interface Props {
  readonly length?: number;
  readonly vertical?: boolean;
  readonly style?: Record<string, unknown>;
  readonly children?: ReactNode;
}

function find(node: ReactNode, pick: (p: Props) => boolean): Props[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => find(child, pick));
  if (node === null || typeof node !== "object" || !("props" in node)) return [];
  const props = (node as ReactElement<Props>).props;
  return [...(pick(props) ? [props] : []), ...find(props.children, pick)];
}

const ENDS: readonly CourtEnd[] = ["top", "bottom", "left", "right"];

describe("attack line of the half court (R102 S6)", () => {
  test.each([200, 320, 411])("runs the whole side between the frames, side %i", (side) => {
    for (const end of ENDS) {
      const layout = {
        kind: end === "left" || end === "right" ? "landscape" : "portrait",
        halfCourtSide: side,
      } as unknown as CourtLayout;
      const tree = HalfCourt({ panel: { color: "blue" } as never, end, layout });
      const lines = find(tree, (p) => p.length !== undefined);
      expect(lines).toHaveLength(1);
      expect(lines[0]?.length).toBe(side - 2 * FRAME);
      expect(lines[0]?.vertical).toBe(layout.kind === "landscape");
    }
  });

  test("an empty court still draws the line, and it is not pinned to both sides", () => {
    const layout = { kind: "portrait", halfCourtSide: 300 } as unknown as CourtLayout;
    const tree = HalfCourt({ panel: { color: "blue" } as never, end: "top", layout });
    const holders = find(tree, (p) => p.style?.["bottom"] !== undefined);
    expect(
      holders.some((p) => p.style?.["left"] !== undefined && p.style["right"] === undefined),
    ).toBe(true);
  });
});
