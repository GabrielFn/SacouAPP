import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { createScaledTokens } from "../../../theme/scale";
import { FirstStepsCard } from "./FirstStepsCard";

vi.mock("react-native", () => ({ View: "View" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: createScaledTokens({ windowWidth: 360, fontScale: 1 }) }),
}));
vi.mock("../../../ui/Button", () => ({ Button: function Button() {} }));
vi.mock("../../../ui/Icons", () => ({ LinkIcon: function LinkIcon() {} }));
vi.mock("../../../ui/Text", () => ({ Text: function Text() {} }));
vi.mock("../../tour/ui/TourTarget", () => ({ TourTarget: function TourTarget() {} }));

interface NodeProps {
  readonly step?: string;
  readonly eligible?: boolean;
  readonly children?: ReactNode;
}

function tourSteps(node: ReactNode): readonly string[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => tourSteps(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  const own =
    typeof element.type === "function" &&
    element.type.name === "TourTarget" &&
    element.props.step !== undefined
      ? [element.props.step]
      : [];
  return [...own, ...tourSteps(element.props.children)];
}

describe("the card Grupo criado explains its buttons to the tour", () => {
  test("the invite and Nova rodada are the targets of steps 2 and 3", () => {
    const card = FirstStepsCard({ onInvite: () => undefined, onNewRound: () => undefined });
    expect(tourSteps(card)).toEqual(["invite", "newRound"]);
  });

  test("with no invite button (a build with no link base) only Nova rodada is a target", () => {
    const card = FirstStepsCard({ onInvite: null, onNewRound: () => undefined });
    expect(tourSteps(card)).toEqual(["newRound"]);
  });
});
