import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import type { Invite } from "../../../services/api/sacou-api";
import { sizes } from "../../../theme/tokens.data";
import { activeLinkRows } from "../model/active-links";
import { ActiveLinks } from "./ActiveLinks";

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({
    colors: {},
    tokens: { spacing: {}, sizes, radii: {}, borderWidths: {} },
  }),
}));
vi.mock("../../../ui/Text", () => ({ Text: () => null }));
vi.mock("../../../ui/Icons", () => ({ LinkIcon: () => null }));
vi.mock("./ListRowFrame", () => ({ ListRowFrame: () => null }));

interface NodeProps {
  readonly accessibilityLabel?: string;
  readonly accessibilityRole?: string;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
  readonly children?: ReactNode;
}

function elementsIn(node: ReactNode): readonly ReactElement<NodeProps>[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => elementsIn(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  // The row component is not rendered by the test: expand it by calling it.
  if (typeof element.type === "function" && element.type.name === "ActiveLinkRow") {
    const render = element.type as (props: NodeProps) => ReactNode;
    return elementsIn(render(element.props));
  }
  return [element, ...elementsIn(element.props.children)];
}

const invite = (inviteId: string, createdAt: string, useCount = 0): Invite => ({
  inviteId,
  createdAt,
  createdBy: "a",
  expiresAt: null,
  useCount,
});

const OLD = invite("old", "2026-11-10T15:00:00Z", 3);
const NEW = invite("new", "2026-11-12T15:00:00Z", 1);
const SHOWN = invite("shown", "2026-11-20T15:00:00Z");

describe("the rows of 'Links valendo'", () => {
  test("the newest first, without the link shown above", () => {
    const rows = activeLinkRows([OLD, SHOWN, NEW], "shown");
    expect(rows.map((row) => row.inviteId)).toEqual(["new", "old"]);
    expect(rows[0]?.text).toBe("Criado em 12 nov · 1 entrada");
    expect(rows[1]?.text).toBe("Criado em 10 nov · 3 entradas");
    expect(rows[0]?.disableLabel).toBe("Desativar o link criado em 12 nov");
  });

  test("no other link: no rows", () => {
    expect(activeLinkRows([SHOWN], "shown")).toEqual([]);
  });
});

describe("ActiveLinks", () => {
  test("shows the title and one 'Desativar' per link; touching it turns that link off", () => {
    const onDisable = vi.fn();
    const nodes = elementsIn(
      ActiveLinks({ rows: activeLinkRows([OLD, NEW], null), disabled: false, onDisable }),
    );
    expect(nodes.some((node) => node.props.children === "Links valendo")).toBe(true);
    const buttons = nodes.filter((node) => node.type === "Pressable");
    expect(buttons.map((button) => button.props.accessibilityLabel)).toEqual([
      "Desativar o link criado em 12 nov",
      "Desativar o link criado em 10 nov",
    ]);
    buttons[1]?.props.onPress?.();
    expect(onDisable).toHaveBeenCalledWith("old");
  });

  test("while one is being turned off, the buttons are disabled", () => {
    const nodes = elementsIn(
      ActiveLinks({ rows: activeLinkRows([OLD], null), disabled: true, onDisable: vi.fn() }),
    );
    expect(nodes.find((node) => node.type === "Pressable")?.props.disabled).toBe(true);
  });

  test("without other links the section does not appear", () => {
    expect(ActiveLinks({ rows: [], disabled: false, onDisable: vi.fn() })).toBeNull();
  });
});
