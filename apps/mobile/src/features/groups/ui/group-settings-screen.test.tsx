import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import { GroupSettingsScreen } from "./GroupSettingsScreen";

vi.mock("expo-router", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../hooks/use-group-settings-screen", () => ({
  useGroupSettingsScreen: () => ({
    ready: {
      group: { name: "Racha", role: "admin" },
      templateLabel: { kind: "none" },
      canManage: true,
      settings: {},
    },
    failure: null,
    bannerText: null,
    form: { message: null, expanded: null },
    openPicker: vi.fn(),
    openSave: vi.fn(),
  }),
}));
vi.mock("../model/group-settings.selectors", () => ({ templateLabelText: () => "" }));
vi.mock("../../../ui/EmptyState", () => ({ EmptyState: "EmptyState" }));
vi.mock("../../../ui/ErrorStrip", () => ({ ErrorStrip: "ErrorStrip" }));
vi.mock("../../../ui/LoadingState", () => ({ LoadingState: "LoadingState" }));
vi.mock("../../../ui/OfflineBanner", () => ({ OfflineBanner: "OfflineBanner" }));
vi.mock("../../../ui/Screen", () => ({ Screen: "Screen" }));
vi.mock("../../../ui/Text", () => ({ Text: "Text" }));
vi.mock("./SettingsBlockView", () => ({ SettingsBlockView: "SettingsBlockView" }));
vi.mock("./SettingsHeader", () => ({ SettingsHeader: "SettingsHeader" }));
vi.mock("./SettingsSheets", () => ({ SettingsSheets: "SettingsSheets" }));
vi.mock("./TemplateUsedRow", () => ({ TemplateUsedRow: "TemplateUsedRow" }));

interface NodeProps {
  readonly spec?: { readonly block: string };
  readonly children?: ReactNode;
}

function typesIn(node: ReactNode): readonly ReactElement<NodeProps>[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => typesIn(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  return [element, ...typesIn(element.props.children)];
}

describe("screen 18 ends at the rules (E6.12, S9, criterion 60)", () => {
  test("the last block is MVP do dia; no Excluir grupo nor Denunciar grupo, even for the admin", () => {
    const elements = typesIn(GroupSettingsScreen({ groupId: "g1" }));
    const kinds = elements.map((element) => element.type);
    const blocks = elements.filter((element) => element.type === "SettingsBlockView");
    expect(blocks.at(-1)?.props.spec?.block).toBe("mvp");
    expect(kinds.at(-1)).toBe("SettingsSheets");
    expect(kinds.filter((kind) => typeof kind !== "string")).toEqual([]);
  });
});
