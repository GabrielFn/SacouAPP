import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { createScaledTokens } from "../../../theme/scale";
import { DrawFooter, type DrawFooterProps } from "./DrawFooter";

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: createScaledTokens({ windowWidth: 360, fontScale: 1 }) }),
}));
vi.mock("../../../ui/Button", () => ({ Button: function Button() {} }));
vi.mock("../../../ui/Text", () => ({ Text: function Text() {} }));
vi.mock("./DrawIcons", () => ({ LockButtonIcon: () => null, SwapIcon: () => null }));
vi.mock("../../tour/ui/TourTarget", () => ({ TourTarget: function TourTarget() {} }));

interface NodeProps {
  readonly step?: string;
  readonly eligible?: boolean;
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

function footerWith(over: Partial<DrawFooterProps>) {
  return DrawFooter({
    hint: "",
    mode: "swap",
    manual: false,
    lockAction: "lock",
    busy: false,
    online: true,
    canConfirm: true,
    onSwap: NOTHING,
    onLock: NOTHING,
    onUnlock: NOTHING,
    onRedraw: NOTHING,
    onConfirm: NOTHING,
    ...over,
  });
}

describe("the confirm button of the draw explains itself to the tour (criterion 27)", () => {
  test("it is the target of step 5, eligible only when not busy and confirming is allowed", () => {
    const eligibleWith = (over: Partial<DrawFooterProps>) =>
      targetsOf(footerWith(over)).map((target) => [target.step, target.eligible]);
    expect(eligibleWith({})).toEqual([["court", true]]);
    expect(eligibleWith({ busy: true })).toEqual([["court", false]]);
    expect(eligibleWith({ canConfirm: false })).toEqual([["court", false]]);
  });
});
