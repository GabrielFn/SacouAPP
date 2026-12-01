import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { RoundFooter } from "./AdminRoundScreen";

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", Text: "Text" }));
vi.mock("expo-router", () => ({ useRouter: () => ({ push: () => undefined }) }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ tokens: { spacing: {} } }),
}));
vi.mock("../../court/hooks/use-round-court-entry", () => ({
  useRoundCourtEntry: () => ({ available: false, open: () => undefined }),
}));
vi.mock("../../../ui/BackBar", () => ({ BackBar: () => null }));
vi.mock("../../../ui/Button", () => ({ Button: () => null }));
vi.mock("../../../ui/ConfirmSheet", () => ({ ConfirmSheet: () => null }));
vi.mock("../../../ui/ErrorStrip", () => ({ ErrorStrip: () => null }));
vi.mock("../../../ui/Screen", () => ({ Screen: () => null }));
vi.mock("../../../ui/Text", () => ({ Text: () => null }));
vi.mock("../../../ui/BottomSheet", () => ({ BottomSheet: () => null }));
vi.mock("../../../ui/Icons", () => ({ PlusIcon: () => null }));
vi.mock("../../../ui/MenuIcons", () => ({ ShareIcon: () => null }));
vi.mock("./AdminPresence", () => ({ AdminLeaveSheet: () => null, AdminPresence: () => null }));
vi.mock("./ConfirmedSheet", () => ({ ConfirmedSheet: () => null }));
vi.mock("./EndedRound", () => ({ EndedBadge: () => null, EndedFooter: () => null }));
vi.mock("./RoundHeading", () => ({ RoundHeading: () => null }));
vi.mock("./AdminRoundBody", () => ({ RoundBody: () => null }));
vi.mock("./SummaryLink", () => ({ SummaryLink: () => null }));
vi.mock("../../tour/ui/TourTarget", () => ({ TourTarget: function TourTarget() {} }));

interface NodeProps {
  readonly step?: string;
  readonly wording?: string;
  readonly children?: ReactNode;
}

function targetsOf(node: ReactNode): readonly NodeProps[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => targetsOf(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  const own =
    typeof element.type === "function" && element.type.name === "TourTarget" ? [element.props] : [];
  return [...own, ...targetsOf(element.props.children)];
}

const NOTHING = (): void => undefined;

function footerWith(drawOff: boolean, actions: readonly ("draw" | "court")[]) {
  return RoundFooter({
    actions,
    drawOff,
    onDraw: NOTHING,
    courtLabel: "Abrir quadra",
    onCourt: NOTHING,
  });
}

describe("the draw button of the round explains itself to the tour", () => {
  test("with the draw off the step carries the manual wording (criterion 23)", () => {
    const wordings = (drawOff: boolean) =>
      targetsOf(footerWith(drawOff, ["draw"])).map((target) => [target.step, target.wording]);
    expect(wordings(true)).toEqual([["draw", "manual"]]);
    expect(wordings(false)).toEqual([["draw", undefined]]);
  });

  test("with no draw button on the round there is no target (criterion 24)", () => {
    expect(targetsOf(footerWith(false, ["court"]))).toEqual([]);
  });
});
