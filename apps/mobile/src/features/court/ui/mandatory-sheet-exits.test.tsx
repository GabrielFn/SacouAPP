import type { ReactElement } from "react";
import { describe, expect, test, vi } from "vitest";

import {
  AttributionSheet,
  type AttributionSheetProps,
  type SkipFooterProps,
} from "./AttributionSheet";
import {
  MandatoryAttributionSheet,
  type MandatoryAttributionSheetProps,
  type MandatoryFooterProps,
} from "./MandatoryAttributionSheet";

vi.mock("react-native", () => ({
  View: "View",
  Pressable: "Pressable",
  ScrollView: "ScrollView",
  Text: "Text",
  StyleSheet: { absoluteFill: {} },
  useWindowDimensions: () => ({ width: 780, height: 360 }),
}));
vi.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
vi.mock("../../../theme/theme-context", async () => {
  const { createScaledTokens } = await import("../../../theme/scale");
  const tokens = createScaledTokens({ windowWidth: 360, fontScale: 1 });
  return {
    useTheme: () => ({ tokens, colors: {} }),
    ThemeProvider: "ThemeProvider",
  };
});
vi.mock("../../../ui/Text", () => ({ Text: "Text" }));
vi.mock("../../../ui/Icons", () => ({ AlertCircleIcon: "Icon", CheckIcon: "Icon" }));

interface ButtonProps {
  readonly children?: unknown;
  readonly label?: string;
  readonly onPress?: () => void;
}

function buttons(node: unknown): ReactElement<ButtonProps>[] {
  if (Array.isArray(node)) return node.flatMap((child) => buttons(child));
  if (typeof node !== "object" || node === null || !("props" in node)) return [];
  const element = node as ReactElement<ButtonProps>;
  return [
    ...(typeof element.props.label === "string" ? [element] : []),
    ...buttons(element.props.children),
  ];
}

function mandatoryFooterLabels(canUndoPoint: boolean): readonly (string | undefined)[] {
  const props = {
    model: { refusal: null },
    warning: null,
    canUndoPoint,
    onUndoPoint: vi.fn(),
    onCloseAttempt: vi.fn(),
  } as unknown as MandatoryAttributionSheetProps;
  const root = MandatoryAttributionSheet(props) as ReactElement<{
    readonly footer: ReactElement<MandatoryFooterProps>;
  }>;
  const { footer } = root.props;
  const render = footer.type as (p: MandatoryFooterProps) => ReactElement<ButtonProps>;
  return buttons(render(footer.props)).map((button) => button.props.label);
}

describe("exits of the sheets (R105, criteria 38, 42 and 44)", () => {
  test("the mandatory sheet never offers Pular, with or without Desfazer ponto", async () => {
    const { courtPlayersStrings } = await import("../../../strings/court-players.pt-BR");
    const { skip, mandatory } = courtPlayersStrings.attribution;
    expect(mandatoryFooterLabels(true)).toEqual([mandatory.undoPoint]);
    expect(mandatoryFooterLabels(false)).toEqual([]);
    expect(mandatoryFooterLabels(true)).not.toContain(skip);
  });

  test("the optional sheet (set-end pending list, screens 24 and 25) keeps Pular", async () => {
    const { courtPlayersStrings } = await import("../../../strings/court-players.pt-BR");
    const onSkip = vi.fn();
    const root = AttributionSheet({
      model: { refusal: null },
      onSkip,
      onClose: vi.fn(),
    } as unknown as AttributionSheetProps) as ReactElement<{
      readonly footer: ReactElement<SkipFooterProps>;
    }>;
    const { footer } = root.props;
    const render = footer.type as (p: SkipFooterProps) => ReactElement<ButtonProps>;
    const [button] = buttons(render(footer.props));
    expect(button?.props.label).toBe(courtPlayersStrings.attribution.skip);
    expect(button?.props.onPress).toBe(onSkip);
  });
});

