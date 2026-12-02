import { describe, expect, test, vi } from "vitest";

import { drawStrings } from "../strings/draw.pt-BR";
import { createScaledTokens } from "../theme/scale";
import { Button } from "./Button";
import { PressableScale } from "./PressableScale";

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("../theme/theme-context", () => ({
  useTheme: () => ({
    colors: new Proxy({}, { get: () => "#000000" }),
    tokens: createScaledTokens({ windowWidth: 320, fontScale: 1 }),
  }),
}));
vi.mock("./Text", () => ({ Text: "Text" }));

interface ButtonRootProps {
  readonly disabled: boolean;
  readonly onPress: (() => void) | undefined;
}

describe("Button on the press scale", () => {
  test("it is a PressableScale, and off (disabled or busy) it is disabled and cannot act", () => {
    const onPress = vi.fn();
    for (const flags of [{ disabled: true }, { busy: true }]) {
      const root = Button({ label: "Salvar", onPress, ...flags });
      expect(root.type).toBe(PressableScale);
      const props = root.props as ButtonRootProps;
      expect(props.disabled).toBe(true);
      expect(props.onPress).toBeUndefined();
    }
    const live = Button({ label: "Salvar", onPress }).props as ButtonRootProps;
    expect(live.disabled).toBe(false);
    expect(live.onPress).toBe(onPress);
  });
});

describe("draw strings write each number once", () => {
  test.each([
    [1, "Racha · 1 confirmado"],
    [14, "Racha · 14 confirmados"],
  ])("header for %i", (amount, expected) => {
    expect(drawStrings.header("Racha", amount)).toBe(expected);
  });

  test("the arrived notes start with one count and keep pt-BR singular and plural", () => {
    for (const arrived of [drawStrings.manual.arrived, drawStrings.stale.arrived]) {
      expect(arrived(1)).toMatch(/^1 confirmou depois/);
      expect(arrived(3)).toMatch(/^3 confirmaram depois/);
    }
  });
});
