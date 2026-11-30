import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import type { MembersSection, MembersSectionKey } from "../model/members-sections";
import { LevelColumnHeader } from "./MemberLevelParts";
import { MembersSectionsList, SectionHead } from "./MembersLists";

vi.mock("react-native", () => ({ View: "View" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({
    colors: {},
    tokens: { spacing: {}, radii: {}, borderWidths: {}, fontSizes: {} },
  }),
}));
vi.mock("../../../ui/Text", () => ({ Text: "Text" }));
vi.mock("./MemberLevelParts", () => ({ LevelColumnHeader: () => null }));
vi.mock("./MemberRow", () => ({ MemberRow: () => null }));

interface NodeProps {
  readonly children?: ReactNode;
}

function elementsIn(node: ReactNode): readonly ReactElement<NodeProps>[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => elementsIn(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  // The head is not rendered by the test: expand it by calling it.
  if (element.type === SectionHead) {
    const render = element.type as (props: NodeProps) => ReactNode;
    return elementsIn(render(element.props));
  }
  return [element, ...elementsIn(element.props.children)];
}

const section = (key: MembersSectionKey, title: string | null): MembersSection => ({
  key,
  title,
  members: [],
  emptyHint: null,
});

function columnHeads(sections: readonly MembersSection[], withLevels: boolean): number {
  const tree = MembersSectionsList({
    sections,
    all: [],
    now: 0,
    levelOf: withLevels ? () => ({ kind: "none", reviewed: false }) : null,
    onLevel: vi.fn(),
    onOptions: vi.fn(),
  });
  return elementsIn(tree).filter((element) => element.type === LevelColumnHeader).length;
}

describe("the head of the level column on screen 19 (criterion 66)", () => {
  test("on top of the first section, which has a title", () => {
    expect(
      columnHeads([section("regular", "Mensalistas (9)"), section("dropIn", "Avulsos (2)")], true),
    ).toBe(1);
  });

  test("on top of the first section also when it has no title (Só você)", () => {
    expect(columnHeads([section("regular", null)], true)).toBe(1);
  });

  test("never without the levels (Placar, Jogador, draw off)", () => {
    expect(columnHeads([section("regular", null)], false)).toBe(0);
    expect(columnHeads([section("regular", "Mensalistas (9)")], false)).toBe(0);
  });
});
