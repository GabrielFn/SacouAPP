import { Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { createScaledTokens } from "../../../theme/scale";
import type { GroupAdjustmentsState } from "../../groups/model/group-adjustments.reducer";
import type { GroupAdjustmentsModel } from "../hooks/use-group-adjustments";
import { GroupAdjustments } from "./GroupAdjustments";

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ colors: {}, tokens: createScaledTokens({ windowWidth: 360, fontScale: 1 }) }),
}));
vi.mock("../../../ui/BottomSheet", () => ({ BottomSheet: function BottomSheet() {} }));
vi.mock("../../../ui/Button", () => ({ Button: function Button() {} }));
vi.mock("../../../ui/ConfirmSheet", () => ({ ConfirmSheet: function ConfirmSheet() {} }));
vi.mock("../../../ui/ErrorStrip", () => ({ ErrorStrip: function ErrorStrip() {} }));
vi.mock("../../../ui/Icons", () => ({ ChevronRightIcon: function ChevronRightIcon() {} }));
vi.mock("../../../ui/Text", () => ({ Text: function Text() {} }));
vi.mock("../../../ui/TextField", () => ({ TextField: function TextField() {} }));

interface Found {
  readonly name: string;
  readonly props: Readonly<Record<string, unknown>>;
}

const LEAVES = new Set([
  "BottomSheet",
  "Button",
  "ConfirmSheet",
  "ErrorStrip",
  "ChevronRightIcon",
  "Text",
  "TextField",
]);

function expand(node: ReactNode): readonly Found[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => expand(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Record<string, ReactNode>>;
  const type = element.type;
  if (type === Fragment) return expand(element.props.children);
  const name = typeof type === "string" ? type : (type as { name: string }).name;
  const self: Found = { name, props: element.props };
  if (typeof type === "string" || LEAVES.has(name))
    return [self, ...expand(element.props.children)];
  return [self, ...expand((type as (props: unknown) => ReactNode)(element.props))];
}

const named = (found: readonly Found[], name: string) => found.filter((item) => item.name === name);
const lines = (found: readonly Found[]) =>
  named(found, "Pressable").map((item) => item.props.accessibilityLabel);

function modelOf(state: GroupAdjustmentsState, extra: Partial<GroupAdjustmentsModel> = {}) {
  return {
    state,
    dispatch: vi.fn(),
    canSave: false,
    leaveErrorText: null,
    save: vi.fn(),
    leave: vi.fn(),
    ...extra,
  } satisfies GroupAdjustmentsModel;
}

/** Stands in for the children the screen passes; never rendered, only found by name. */
function EndMarker() {
  return null;
}

const CLOSED: GroupAdjustmentsState = { kind: "closed" };
const NAME = "Racha de terça";

function draw(model: GroupAdjustmentsModel, role: "admin" | "coAdmin" | "scorekeeper" | "player") {
  const onRules = vi.fn();
  const onLeft = vi.fn();
  const found = expand(GroupAdjustments({ role, name: NAME, model, onRules, onLeft }));
  return { found, onRules, onLeft };
}

describe("the lines of Ajustes do grupo, by role (criterion 21)", () => {
  test.each(["admin", "coAdmin"] as const)("%s: Como jogamos, Nome do grupo and Sair", (role) => {
    expect(lines(draw(modelOf(CLOSED), role).found)).toEqual([
      "Como jogamos, regras, dia, horário e local",
      "Nome do grupo: Racha de terça. Mudar",
      "Sair do grupo",
    ]);
  });

  test.each(["scorekeeper", "player"] as const)("%s: no Nome do grupo", (role) => {
    expect(lines(draw(modelOf(CLOSED), role).found)).toEqual([
      "Como jogamos, regras, dia, horário e local",
      "Sair do grupo",
    ]);
  });

  test("what the screen passes in (Excluir and Denunciar, S9) comes after the lines", () => {
    const found = expand(
      GroupAdjustments({
        role: "admin",
        name: NAME,
        model: modelOf(CLOSED),
        onRules: vi.fn(),
        onLeft: vi.fn(),
        children: <EndMarker />,
      }),
    );
    const names = found.map((item) => item.name);
    expect(names.indexOf("EndMarker")).toBeGreaterThan(names.lastIndexOf("Pressable"));
  });

  test("every line keeps the 44 floor", () => {
    for (const line of named(draw(modelOf(CLOSED), "admin").found, "Pressable")) {
      expect((line.props.style as { minHeight: number }).minHeight).toBeGreaterThanOrEqual(44);
    }
  });

  test("a long value is cut at its end, in its own box, and never runs over the label", () => {
    const { found } = draw(modelOf(CLOSED), "admin");
    const lineCount = named(found, "Pressable").length;
    const boxes = named(found, "View").filter(
      (box) => (box.props.style as { overflow?: string } | undefined)?.overflow === "hidden",
    );
    const values = named(found, "Text").filter((text) => text.props.numberOfLines === 1);
    const labels = named(found, "Text").filter(
      (text) => (text.props.style as { flexShrink?: number } | undefined)?.flexShrink === 0,
    );
    expect(boxes).toHaveLength(lineCount);
    expect(values).toHaveLength(lineCount);
    for (const value of values) expect(value.props.ellipsizeMode).toBe("tail");
    expect(labels).toHaveLength(lineCount);
  });

  test("Como jogamos opens screen 18; Nome opens the sheet with today's name; Sair asks first", () => {
    const model = modelOf(CLOSED);
    const { found, onRules } = draw(model, "admin");
    for (const line of named(found, "Pressable")) (line.props.onPress as () => void)();
    expect(onRules).toHaveBeenCalledTimes(1);
    expect(model.dispatch).toHaveBeenNthCalledWith(1, { type: "rename-opened", name: NAME });
    expect(model.dispatch).toHaveBeenNthCalledWith(2, { type: "leave-asked" });
  });
});

describe("the sheet of the name (criteria 22 and 23)", () => {
  const open = (extra: Partial<Extract<GroupAdjustmentsState, { kind: "rename" }>> = {}) =>
    ({ kind: "rename", draft: NAME, saving: false, errorText: null, ...extra }) as const;

  test("open with the name filled, Salvar off while nothing changes", () => {
    const { found } = draw(modelOf(open()), "admin");
    expect(named(found, "BottomSheet")[0]?.props.visible).toBe(true);
    expect(named(found, "TextField")[0]?.props.value).toBe(NAME);
    const [save, cancel] = named(found, "Button");
    expect(save?.props.label).toBe("Salvar");
    expect(save?.props.disabled).toBe(true);
    expect(cancel?.props.label).toBe("Cancelar");
  });

  test("a refused save keeps what was typed, shows the text and Salvar can be touched again", () => {
    const model = modelOf(open({ draft: "Novo", errorText: "Sem conexão." }), { canSave: true });
    const { found } = draw(model, "admin");
    expect(named(found, "TextField")[0]?.props).toMatchObject({
      value: "Novo",
      error: "Sem conexão.",
    });
    const [save] = named(found, "Button");
    expect(save?.props.disabled).toBe(false);
    (save?.props.onPress as () => void)();
    expect(model.save).toHaveBeenCalledTimes(1);
  });

  test("saving: the button says busy", () => {
    const [save] = named(draw(modelOf(open({ saving: true })), "admin").found, "Button");
    expect(save?.props.busy).toBe(true);
  });

  test("Cancelar closes without saving", () => {
    const model = modelOf(open({ draft: "Novo" }), { canSave: true });
    const [, cancel] = named(draw(model, "admin").found, "Button");
    (cancel?.props.onPress as () => void)();
    expect(model.dispatch).toHaveBeenCalledWith({ type: "closed" });
    expect(model.save).not.toHaveBeenCalled();
  });
});

describe("Sair do grupo (criterion 25)", () => {
  test("the same confirmation as sheet 19c; confirming leaves and then goes back", () => {
    const model = modelOf({ kind: "leave" });
    const { found, onLeft } = draw(model, "player");
    const [confirm] = named(found, "ConfirmSheet");
    expect(confirm?.props).toMatchObject({
      visible: true,
      title: "Sair do grupo?",
      confirmLabel: "Sair",
    });
    (confirm?.props.onConfirm as () => void)();
    expect(model.leave).toHaveBeenCalledWith(onLeft);
  });

  test("the last admin refusal shows its text", () => {
    const model = modelOf(CLOSED, { leaveErrorText: "Promova outro admin antes." });
    expect(named(draw(model, "admin").found, "ErrorStrip")[0]?.props.text).toBe(
      "Promova outro admin antes.",
    );
  });
});
