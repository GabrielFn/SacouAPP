import { defaultGroupSettings, type GroupSettings } from "@sacou/match-engine";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { withLeaf } from "../model/settings-patch";
import { SETTINGS_SCREEN } from "../model/settings-layout";
import { SettingsBlockView, type SettingsBlockViewProps } from "./SettingsBlockView";

vi.mock("./BlockParts", () => ({ BlockFrame: "BlockFrame", BlockHeader: "BlockHeader" }));
vi.mock("./SettingRows", () => ({
  ChoiceRow: "ChoiceRow",
  HelpLine: "HelpLine",
  QueueRuleRow: "QueueRuleRow",
  SwitchRow: "SwitchRow",
  ValueRow: "ValueRow",
}));

interface NodeProps {
  readonly [key: string]: unknown;
  readonly children?: ReactNode;
}

function elementsIn(node: ReactNode): readonly ReactElement<NodeProps>[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => elementsIn(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  return [element, ...elementsIn(element.props.children)];
}

function propsFor(settings: GroupSettings): SettingsBlockViewProps {
  const spec = SETTINGS_SCREEN.find((block) => block.block === "stats");
  if (spec === undefined) throw new Error("no stats block");
  return {
    spec,
    settings,
    editable: true,
    expanded: false,
    onToggleExpanded: vi.fn(),
    onLeafChange: vi.fn(),
    onOpenField: vi.fn(),
    onOpenSchedule: vi.fn(),
    onOpenQueueRule: vi.fn(),
  };
}

const base = defaultGroupSettings();

function rowViews(settings: GroupSettings): readonly ReactElement<NodeProps>[] {
  return elementsIn(SettingsBlockView(propsFor(settings))).filter(
    (element) => typeof element.type === "function",
  );
}

describe("the Estatisticas block as rendered (R109)", () => {
  test("the explanation shows with the switch off and on; the required line only on", () => {
    const off = withLeaf(base, "mvp.individualPoints", false);
    const on = withLeaf(base, "mvp.individualPoints", true);
    const helps = (settings: GroupSettings) =>
      elementsIn(SettingsBlockView(propsFor(settings))).filter((e) => e.type === "HelpLine");
    expect(helps(off)).toHaveLength(1);
    expect(helps(on)).toHaveLength(1);
    expect(rowViews(off)).toHaveLength(0);
    expect(rowViews(on)).toHaveLength(1);
  });

  test("the required line renders a switch without the Pro mark", () => {
    const on = withLeaf(base, "mvp.individualPoints", true);
    const [rowView] = rowViews(on);
    if (rowView === undefined) throw new Error("no row");
    const Row = rowView.type as (props: NodeProps) => ReactNode;
    const rendered = elementsIn(Row(rowView.props));
    const switchRow = rendered.find((e) => e.type === "SwitchRow");
    expect(switchRow?.props.path).toBe("mvp.individualPointsRequired");
    expect(switchRow?.props.pro).toBe(false);
  });
});
