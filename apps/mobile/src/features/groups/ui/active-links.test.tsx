import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import type { Invite } from "../../../services/api/sacou-api";
import { sizes } from "../../../theme/tokens.data";
import { activeLinkRows, disableStepOf } from "../model/active-links";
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
vi.mock("../../../ui/ConfirmSheet", () => ({ ConfirmSheet: "ConfirmSheet" }));
vi.mock("../../../ui/ErrorStrip", () => ({ ErrorStrip: "ErrorStrip" }));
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

const base = {
  rows: [],
  disabled: false,
  onAsk: vi.fn(),
  confirmingInviteId: null,
  errorText: null,
  onConfirm: vi.fn(),
  onCancel: vi.fn(),
};

const invite = (
  inviteId: string,
  createdAt: string,
  useCount = 0,
  memberType: Invite["memberType"] = "dropIn",
): Invite => ({
  inviteId,
  createdAt,
  createdBy: "a",
  expiresAt: null,
  useCount,
  memberType,
});

const OLD = invite("old", "2026-11-10T15:00:00Z", 3);
const NEW = invite("new", "2026-11-12T15:00:00Z", 1, "regular");
const SHOWN = invite("shown", "2026-11-20T15:00:00Z");

describe("the rows of 'Links valendo'", () => {
  test("every valid link, the shown one too, the newest first, each with its type", () => {
    const rows = activeLinkRows([OLD, SHOWN, NEW]);
    expect(rows.map((row) => row.inviteId)).toEqual(["shown", "new", "old"]);
    expect(rows[1]?.text).toBe("Mensalista · criado em 12 nov · 1 entrada");
    expect(rows[2]?.text).toBe("Avulso · criado em 10 nov · 3 entradas");
    expect(rows[1]?.disableLabel).toBe("Desativar o link de mensalista criado em 12 nov");
  });

  test("no link: no rows", () => {
    expect(activeLinkRows([])).toEqual([]);
  });

  test("turning off the shown link swaps it for a new one; any other is only turned off", () => {
    expect(disableStepOf("shown", "shown")).toBe("regenerateShown");
    expect(disableStepOf("old", "shown")).toBe("revoke");
    expect(disableStepOf("old", null)).toBe("revoke");
  });
});

describe("ActiveLinks", () => {
  test("shows the title and one 'Desativar' per link; touching it turns that link off", () => {
    const onDisable = vi.fn();
    const nodes = elementsIn(
      ActiveLinks({ ...base, rows: activeLinkRows([OLD, NEW]), onAsk: onDisable }),
    );
    expect(nodes.some((node) => node.props.children === "Links valendo (2)")).toBe(true);
    const buttons = nodes.filter((node) => node.type === "Pressable");
    expect(buttons.map((button) => button.props.accessibilityLabel)).toEqual([
      "Desativar o link de mensalista criado em 12 nov",
      "Desativar o link de avulso criado em 10 nov",
    ]);
    buttons[1]?.props.onPress?.();
    expect(onDisable).toHaveBeenCalledWith("old");
  });

  test("while one is being turned off, the buttons are disabled", () => {
    const nodes = elementsIn(ActiveLinks({ ...base, rows: activeLinkRows([OLD]), disabled: true }));
    expect(nodes.find((node) => node.type === "Pressable")?.props.disabled).toBe(true);
  });

  test("touching Desativar only asks: the confirmation opens and nothing is revoked", () => {
    const onAsk = vi.fn();
    const onConfirm = vi.fn();
    const nodes = elementsIn(
      ActiveLinks({ ...base, rows: activeLinkRows([OLD]), onAsk, onConfirm }),
    );
    nodes.find((node) => node.type === "Pressable")?.props.onPress?.();
    expect(onAsk).toHaveBeenCalledWith("old");
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test("the confirmation shows the texts, confirming revokes once, cancelling does not", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    const nodes = elementsIn(
      ActiveLinks({
        ...base,
        rows: activeLinkRows([OLD]),
        confirmingInviteId: "old",
        onConfirm,
        onCancel,
      }),
    );
    const sheet = nodes.find((node) => node.type === "ConfirmSheet");
    const props = sheet?.props as unknown as Record<string, unknown>;
    expect(props.visible).toBe(true);
    expect(props.title).toBe("Desativar este link?");
    expect(props.body).toBe("Quem tiver este link não entra mais por ele.");
    (props.onCancel as () => void)();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).toHaveBeenCalledTimes(1);
    (props.onConfirm as () => void)();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledWith("old");
  });

  test("without a question the confirmation is closed", () => {
    const nodes = elementsIn(ActiveLinks({ ...base, rows: activeLinkRows([OLD]) }));
    const sheet = nodes.find((node) => node.type === "ConfirmSheet");
    expect((sheet?.props as unknown as { visible: boolean }).visible).toBe(false);
  });

  test("a failed turn-off shows the error", () => {
    const nodes = elementsIn(
      ActiveLinks({ ...base, rows: activeLinkRows([OLD]), errorText: "Sem conexão" }),
    );
    const strip = nodes.find((node) => node.type === "ErrorStrip");
    expect((strip?.props as unknown as { text: string }).text).toBe("Sem conexão");
  });

  test("without other links the section does not appear", () => {
    expect(ActiveLinks({ ...base, rows: [] })).toBeNull();
  });
});
