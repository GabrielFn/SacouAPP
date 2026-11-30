import type { ReactElement } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import type { Member } from "../../../services/api/sacou-api";
import { member } from "../model/members.test.fixture";
import { MembersScreen, TypeChangeNotice } from "./MembersScreen";

const state = vi.hoisted(() => ({
  inviteBaseUrl: null as string | null,
  canInvite: true,
  canRate: false,
  drawEnabled: undefined as boolean | undefined,
  pendingCount: 0,
  reportSent: false,
  members: [] as readonly Member[],
  typeNotice: null as string | null,
  role: "admin",
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useState: (initial: unknown) => [initial, () => undefined],
}));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", Text: "Text" }));
vi.mock("expo-router", () => ({ useRouter: () => ({ push: () => undefined }) }));
vi.mock("../../../services/services-context", () => ({
  useServices: () => ({ inviteBaseUrl: state.inviteBaseUrl }),
}));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({ tokens: { spacing: { s10: 10 } } }),
}));
vi.mock("../hooks/use-members-screen", () => ({
  useMembersScreen: () => ({
    group: { data: { name: "Racha", role: state.role, activeMembers: state.members.length } },
    members: { data: state.members },
    regularsEnabled: true,
    typeNotice: state.typeNotice,
    canInvite: state.canInvite,
    levelOf: state.canRate ? () => ({ kind: "none", reviewed: false }) : null,
    drawEnabled: state.drawEnabled,
    pendingCount: state.pendingCount,
    levelSheet: null,
    errorText: null,
    sheet: null,
    state: { sheetMemberId: null },
    dispatch: () => undefined,
    report: { target: null, sent: state.reportSent },
  }),
}));
vi.mock("../../../ui/BackBar", () => ({ BackBar: () => null }));
vi.mock("../../../ui/Button", () => ({ Button: () => null }));
vi.mock("../../../ui/ConfirmSheet", () => ({ ConfirmSheet: () => null }));
vi.mock("../../../ui/EmptyState", () => ({ EmptyState: () => null }));
vi.mock("../../../ui/ErrorStrip", () => ({ ErrorStrip: () => null }));
vi.mock("../../../ui/LoadingState", () => ({ LoadingState: () => null }));
vi.mock("../../../ui/Screen", () => ({ Screen: () => null }));
vi.mock("../../../ui/Text", () => ({ Text: () => null }));
vi.mock("../../../ui/Icons", () => ({
  LinkIcon: () => null,
  LockIcon: () => null,
  QrIcon: () => null,
  WarningIcon: () => null,
}));
vi.mock("./MemberOptionsSheet", () => ({ MemberOptionsSheet: () => null }));
vi.mock("./MemberLevelParts", () => ({
  LevelPrivacyLine: function LevelPrivacyLine() {
    return null;
  },
  PendingNotesStrip: function PendingNotesStrip() {
    return null;
  },
  MemberLevelDialog: () => null,
}));
vi.mock("./MembersLists", () => ({ MembersSectionsList: () => null }));
vi.mock("./ReportSheet", () => ({ ReportDialog: () => null }));

type Element = ReactElement<{ children?: unknown }>;

/** The names of the components drawn right inside the screen (they are not rendered further). */
const childNames = (): readonly string[] => {
  const screen = MembersScreen({ groupId: "g" }) as Element;
  const children = [screen.props.children].flat(2) as readonly (Element | null | false)[];
  return children.flatMap((child) =>
    child !== null && child !== false && typeof child.type === "function" ? [child.type.name] : [],
  );
};

/** The count handed to the strip of the draw notes; 0 draws nothing. */
const pendingNotesCount = (): number | undefined => {
  const screen = MembersScreen({ groupId: "g" }) as Element;
  const children = [screen.props.children].flat(2) as readonly (Element | null | false)[];
  const strip = children.find(
    (child) =>
      child !== null &&
      child !== false &&
      typeof child.type === "function" &&
      child.type.name === "PendingNotes",
  );
  return (strip as ReactElement<{ count: number }> | undefined)?.props.count;
};

const footerOf = (): unknown =>
  (MembersScreen({ groupId: "g" }) as ReactElement<{ footer: unknown }>).props.footer;

describe("the invite footer of screen 19", () => {
  beforeEach(() => {
    state.inviteBaseUrl = "https://sacou.example/convite";
    state.canInvite = true;
  });

  test("shows Convidar for who manages invites when the app has a link base", () => {
    expect(footerOf()).toBeDefined();
  });

  test("hides Convidar when the build has no invite base url", () => {
    state.inviteBaseUrl = null;
    expect(footerOf()).toBeUndefined();
  });

  test("hides Convidar from who cannot manage invites", () => {
    state.canInvite = false;
    expect(footerOf()).toBeUndefined();
  });
});

describe("the level is only for admins and co-admins (ADR 0047; criteria 64 to 66)", () => {
  beforeEach(() => {
    state.canRate = false;
    state.drawEnabled = true;
    state.pendingCount = 0;
  });

  test("Placar and Jogador see no pending strip and no privacy line", () => {
    expect(pendingNotesCount()).toBe(0);
    expect(childNames()).not.toContain("LevelPrivacyLine");
  });

  test("an admin with the draw on sees the informative strip and the privacy line", () => {
    state.canRate = true;
    state.pendingCount = 3;
    expect(pendingNotesCount()).toBe(3);
    expect(childNames()).toContain("LevelPrivacyLine");
  });

  test("nothing pending: the privacy line stays, the strip leaves", () => {
    state.canRate = true;
    expect(pendingNotesCount()).toBe(0);
    expect(childNames()).toContain("LevelPrivacyLine");
  });

  test.each([false, undefined])("the draw %s: no strip and no privacy line", (drawEnabled) => {
    state.canRate = true;
    state.drawEnabled = drawEnabled;
    expect(pendingNotesCount()).toBe(0);
    expect(childNames()).not.toContain("LevelPrivacyLine");
  });
});

describe("Denúncia enviada (E6.6)", () => {
  beforeEach(() => {
    state.reportSent = false;
  });

  const noticeShown = (): unknown => {
    const screen = MembersScreen({ groupId: "g" }) as Element;
    const children = [screen.props.children].flat(2) as readonly (Element | null | false)[];
    const notice = children.find(
      (child) =>
        child !== null &&
        child !== false &&
        typeof child.type === "function" &&
        child.type.name === "ReportSentNotice",
    );
    return (notice as ReactElement<{ visible: boolean }> | undefined)?.props.visible;
  };

  test("shows the notice only after a report went through", () => {
    expect(noticeShown()).toBe(false);
    state.reportSent = true;
    expect(noticeShown()).toBe(true);
  });
});

/** Every component name under the screen, going into fragments too. */
function deepNames(node: unknown): readonly string[] {
  if (Array.isArray(node)) return node.flatMap(deepNames);
  if (node === null || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  const own = typeof element.type === "function" ? [element.type.name] : [];
  return [...own, ...deepNames(element.props.children)];
}

describe("the state Só você (criterion 15a)", () => {
  beforeEach(() => {
    state.inviteBaseUrl = "https://sacou.example/convite";
    state.canInvite = true;
    state.role = "admin";
    state.members = [member("me", "admin", { isMe: true, memberType: "regular" })];
  });

  const bodyNames = () => deepNames((MembersScreen({ groupId: "g" }) as Element).props.children);

  test("alone: the notice and the one invite button are in the body, and there is no footer", () => {
    expect(footerOf()).toBeUndefined();
    expect(bodyNames()).toContain("OnlyYouNotice");
    expect(bodyNames().filter((name) => name === "InviteButton")).toHaveLength(1);
  });

  test("with a second member: the invite button goes to the footer and the notice leaves", () => {
    state.members = [...state.members, member("b", "player")];
    expect(footerOf()).toBeDefined();
    expect(bodyNames()).not.toContain("OnlyYouNotice");
    expect(bodyNames()).not.toContain("InviteButton");
  });

  test("a build without the invite base shows neither the notice nor the button", () => {
    state.inviteBaseUrl = null;
    expect(footerOf()).toBeUndefined();
    expect(bodyNames()).not.toContain("InviteButton");
  });
});

describe("the change of type is announced (criterion 19)", () => {
  beforeEach(() => {
    state.typeNotice = null;
  });

  const noticeText = (): unknown => {
    const screen = MembersScreen({ groupId: "g" }) as Element;
    const children = [screen.props.children].flat(2) as readonly (Element | null | false)[];
    const notice = children.find(
      (child) =>
        child !== null &&
        child !== false &&
        typeof child.type === "function" &&
        child.type.name === "TypeChangeNotice",
    );
    return (notice as ReactElement<{ text: string | null }> | undefined)?.props.text;
  };

  test("no sentence until a change went through", () => {
    expect(noticeText()).toBeNull();
  });

  test("after a change the sentence is handed to the live region", () => {
    state.typeNotice = "Joao agora é mensalista.";
    expect(noticeText()).toBe("Joao agora é mensalista.");
  });

  test("the notice is a polite live region", () => {
    const tree = TypeChangeNotice({ text: "Joao agora é mensalista." }) as ReactElement<{
      accessibilityLiveRegion: string;
    }>;
    expect(tree.props.accessibilityLiveRegion).toBe("polite");
  });
});
