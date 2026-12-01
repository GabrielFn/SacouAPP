import type { ReactElement, ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { CreateGroupTemplateScreen } from "./CreateGroupTemplateScreen";
import { FromScratchLink } from "./FromScratchLink";

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial, () => undefined],
}));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", Text: "Text" }));
vi.mock("expo-router", () => ({
  useRouter: () => ({ push: () => undefined, canGoBack: () => true, back: () => undefined }),
}));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ tokens: { spacing: { s10: 10 } } }),
}));

vi.mock("../../../ui/Button", () => ({ Button: function Button() {} }));
vi.mock("../../../ui/Screen", () => ({ Screen: function Screen() {} }));
vi.mock("../../../ui/StepHeader", () => ({ StepHeader: function StepHeader() {} }));
vi.mock("./StepIntro", () => ({ StepIntro: function StepIntro() {} }));
vi.mock("./TemplateOption", () => ({ TemplateOption: function TemplateOption() {} }));
vi.mock("./FromScratchLink", () => ({ FromScratchLink: function FromScratchLink() {} }));

describe("screen 04", () => {
  test("Do zero comes right after the intro, before the list of templates", () => {
    const screen = CreateGroupTemplateScreen() as ReactElement<{ children: ReactNode[] }>;
    const children = screen.props.children as ReactElement<{ accessibilityRole?: string }>[];
    const scratch = children.findIndex((child) => child.type === FromScratchLink);
    const list = children.findIndex((child) => child.props.accessibilityRole === "radiogroup");
    expect(scratch).toBeGreaterThanOrEqual(0);
    expect(scratch).toBeLessThan(list);
  });
});
