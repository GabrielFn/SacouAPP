import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { createScaledTokens } from "../../../theme/scale";
import { RowLabel } from "./AccountRow";

vi.mock("react-native", () => ({
  Pressable: "Pressable",
  View: "View",
  useWindowDimensions: () => ({ fontScale: 1.5 }),
}));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({
    colors: {},
    tokens: createScaledTokens({ windowWidth: 360, fontScale: 1.5 }),
  }),
}));
vi.mock("../../../ui/Icons", () => ({ ChevronRightIcon: function ChevronRightIcon() {} }));
vi.mock("../../../ui/Text", () => ({ Text: function Text() {} }));

interface NodeProps {
  readonly children?: ReactNode;
  readonly style?: { readonly flex?: number; readonly textAlign?: string };
}

/** The elements that hold a given text as their only child. */
function holdersOf(node: ReactNode, text: string): readonly ReactElement<NodeProps>[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => holdersOf(child, text));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  const own = element.props.children === text ? [element] : [];
  return [...own, ...holdersOf(element.props.children, text)];
}

describe("a row with a description", () => {
  test("the description sits under the label, not squeezed to the right of it", () => {
    const row = RowLabel({
      label: "Ver o tutorial",
      description: "Texto longo",
      oneLine: false,
      hasNote: false,
    });
    const [description] = holdersOf(row, "Texto longo");
    expect(description?.props.style?.textAlign).toBeUndefined();
    expect(description?.props.style?.flex).toBeUndefined();
    expect(holdersOf(row, "Ver o tutorial")).toHaveLength(1);
  });
});
