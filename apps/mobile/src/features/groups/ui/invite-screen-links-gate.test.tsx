import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import { InviteScreen } from "./InviteScreen";

let role: string | undefined = "admin";
let viewKind: "ready" | "loading" = "ready";

vi.mock("react-native", () => ({ Pressable: "Pressable", View: "View" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ tokens: { spacing: {}, sizes: {}, radii: {}, borderWidths: {} } }),
}));
vi.mock("../queries/use-group-queries", () => ({
  useGroup: () => ({ data: role === undefined ? undefined : { name: "Racha", role } }),
}));
vi.mock("../hooks/use-invite-screen", () => ({
  useInviteScreen: () => ({
    typeChoice: null,
    texts: null,
    view: { kind: viewKind },
    state: { confirmingRegenerate: false },
    closeRegenerate: vi.fn(),
    regenerate: vi.fn(),
  }),
}));
vi.mock("../hooks/use-active-links", () => ({ useActiveLinks: vi.fn() }));
vi.mock("../navigation", () => ({ groupMembersHref: () => "/members" }));
vi.mock("./ActiveLinks", () => ({ ActiveLinks: function ActiveLinks() {} }));
vi.mock("../../../ui/BackBar", () => ({ BackBar: "BackBar" }));
vi.mock("../../../ui/Button", () => ({ Button: "Button" }));
vi.mock("../../../ui/ConfirmSheet", () => ({ ConfirmSheet: "ConfirmSheet" }));
vi.mock("../../../ui/EmptyState", () => ({ EmptyState: "EmptyState" }));
vi.mock("../../../ui/LoadingState", () => ({ LoadingState: "LoadingState" }));
vi.mock("../../../ui/QrCode", () => ({ QrCode: "QrCode" }));
vi.mock("../../../ui/Screen", () => ({ Screen: "Screen" }));
vi.mock("../../../ui/SegmentedControl", () => ({ SegmentedControl: "SegmentedControl" }));
vi.mock("../../../ui/Text", () => ({ Text: "Text" }));
vi.mock("../../../ui/Icons", () => ({ LinkIcon: "LinkIcon" }));

interface NodeProps {
  readonly children?: ReactNode;
}

function names(node: ReactNode): readonly string[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => names(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<NodeProps>;
  const type = element.type;
  const own = typeof type === "string" ? type : (type as { name: string }).name;
  return [own, ...names(element.props.children)];
}

describe("'Links valendo' on the 19d only for who organizes (E6.12 criterion 54)", () => {
  beforeEach(() => {
    role = "admin";
    viewKind = "ready";
  });

  test.each([
    ["admin", true],
    ["coAdmin", true],
    ["scorekeeper", false],
    ["player", false],
  ])("role %s: section drawn is %s", (given, drawn) => {
    role = given;
    expect(names(InviteScreen({ groupId: "g1" })).includes("ActiveLinksSection")).toBe(drawn);
  });

  test("nothing while the group's role is unknown, and nothing while the link is not ready", () => {
    role = undefined;
    expect(names(InviteScreen({ groupId: "g1" })).includes("ActiveLinksSection")).toBe(false);
    role = "admin";
    viewKind = "loading";
    expect(names(InviteScreen({ groupId: "g1" })).includes("ActiveLinksSection")).toBe(false);
  });
});
