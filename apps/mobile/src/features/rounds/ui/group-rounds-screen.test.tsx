import { Fragment, isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, test, vi } from "vitest";

import type { GroupRole, RoundSummary } from "../../../services/api/sacou-api";
import { createScaledTokens } from "../../../theme/scale";
import {
  groupInviteHref,
  groupMembersHref,
  groupRatingsHref,
  groupSettingsHref,
  groupsHref,
} from "../../groups/navigation";
import type { GroupHeaderModel } from "../hooks/use-group-header";
import type { GroupRoundsModel } from "../hooks/use-group-rounds";
import { groupRoundsView } from "../model/group-rounds";
import { createRoundHref, roundHref, summaryHref } from "../navigation";
import { GroupRoundRow } from "./GroupRoundRow";
import { GroupRoundsContent, GroupRoundsScreen } from "./GroupRoundsScreen";

interface ScreenState {
  width: number;
  push: ReturnType<typeof vi.fn>;
  replace: ReturnType<typeof vi.fn>;
  model: GroupRoundsModel;
  header: GroupHeaderModel;
  inviteBaseUrl: string | null;
  /** What `useNotesEntry` decided (its rules are tested in `notes-entry.test.ts`). */
  notes: number | null;
}

const screen = vi.hoisted((): ScreenState => ({
  width: 360,
  push: vi.fn(),
  replace: vi.fn(),
  model: { kind: "loading" },
  header: { name: "Racha de terça", role: "admin", activeMembers: 14 },
  inviteBaseUrl: "https://sacou.example/c",
  notes: null,
}));

vi.mock("expo-router", () => ({
  useRouter: () => ({ push: screen.push, replace: screen.replace }),
}));
vi.mock("../hooks/use-group-adjustments", () => ({
  useGroupAdjustments: () => ({ kind: "adjustments" }),
}));
vi.mock("./GroupAdjustments", () => ({ GroupAdjustments: function GroupAdjustments() {} }));
vi.mock("../../groups/ui/GroupEndActions", () => ({
  GroupEndActions: function GroupEndActions() {},
}));
vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable" }));
vi.mock("../../../theme/theme-context", () => ({
  useTheme: () => ({
    colors: {},
    tokens: createScaledTokens({ windowWidth: screen.width, fontScale: 1 }),
  }),
}));
vi.mock("../hooks/use-group-rounds", () => ({ useGroupRounds: () => screen.model }));
vi.mock("../../groups/hooks/use-notes-entry", () => ({ useNotesEntry: () => screen.notes }));
vi.mock("../hooks/use-group-header", () => ({ useGroupHeader: () => screen.header }));
vi.mock("../../tour/ui/TourTarget", () => ({
  TourTarget: ({ children }: { readonly children: ReactNode }) => children,
}));
vi.mock("../../../services/services-context", () => ({
  useServices: () => ({ inviteBaseUrl: screen.inviteBaseUrl }),
}));
vi.mock("../../../ui/Button", () => ({ Button: function Button() {} }));
vi.mock("../../../ui/BackBar", () => ({ BackBar: function BackBar() {} }));
vi.mock("../../../ui/EmptyState", () => ({ EmptyState: function EmptyState() {} }));
vi.mock("../../../ui/Icons", () => ({
  PlusIcon: function PlusIcon() {},
  LinkIcon: function LinkIcon() {},
  GroupIcon: function GroupIcon() {},
  RulesIcon: function RulesIcon() {},
  BalanceIcon: function BalanceIcon() {},
  ChevronRightIcon: function ChevronRightIcon() {},
}));
vi.mock("../../../ui/LoadingState", () => ({ LoadingState: function LoadingState() {} }));
vi.mock("../../../ui/OfflineBanner", () => ({ OfflineBanner: function OfflineBanner() {} }));
vi.mock("../../../ui/PillButton", () => ({ PillButton: function PillButton() {} }));
vi.mock("../../../ui/Screen", () => ({ Screen: function Screen() {} }));
vi.mock("../../../ui/Text", () => ({ Text: function Text() {} }));
vi.mock("../../groups/ui/DayStrip", () => ({ DayStrip: function DayStrip() {} }));
vi.mock("./RoundCardStatus", () => ({ RoundCardStatus: function RoundCardStatus() {} }));

interface Found {
  readonly name: string;
  readonly props: Readonly<Record<string, unknown>>;
}

const LEAVES = new Set([
  "BackBar",
  "EmptyState",
  "PlusIcon",
  "LinkIcon",
  "GroupIcon",
  "Button",
  "LoadingState",
  "OfflineBanner",
  "PillButton",
  "Screen",
  "Text",
  "DayStrip",
  "RoundCardStatus",
  "GroupAdjustments",
  "GroupEndActions",
]);

/** Renders our own components by calling them, and keeps every element on the way (the leaves stay as they are). */
function expand(node: ReactNode): readonly Found[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => expand(child));
  if (!isValidElement(node)) return [];
  const element = node as ReactElement<Record<string, ReactNode>>;
  const type = element.type;
  if (type === Fragment) return expand(element.props.children);
  const name = typeof type === "string" ? type : (type as { name: string }).name;
  const self: Found = { name, props: element.props };
  if (typeof type === "string" || LEAVES.has(name)) {
    return [self, ...expand(element.props.children)];
  }
  const render = type as (props: unknown) => ReactNode;
  return [self, ...expand(render(element.props))];
}

const named = (found: readonly Found[], name: string) => found.filter((item) => item.name === name);
const texts = (found: readonly Found[]) =>
  named(found, "Text").flatMap((item) =>
    typeof item.props.children === "string" ? [item.props.children] : [],
  );

const START = Date.parse("2026-11-19T20:00:00Z");
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

function round(id: string, startsAt: number, extra: Partial<RoundSummary> = {}): RoundSummary {
  return {
    roundId: id,
    seriesId: null,
    localDate: "2026-11-19",
    localTime: "17:00",
    startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(startsAt + HOUR_MS).toISOString(),
    venue: "Ginásio Sesc",
    status: "scheduled",
    capacity: 12,
    goingCount: 3,
    waitlistCount: 0,
    me: { status: null, position: null },
    ...extra,
  };
}

function listOf(
  rounds: readonly RoundSummary[],
  canCreate: boolean,
  now = START - HOUR_MS,
): GroupRoundsModel {
  return {
    kind: "list",
    view: groupRoundsView("g1", rounds, now),
    canCreate,
    roundCount: rounds.length,
    bannerText: null,
  };
}

function render(model: GroupRoundsModel): readonly Found[] {
  screen.model = model;
  return expand(GroupRoundsScreen({ groupId: "g1" }));
}

beforeEach(() => {
  screen.push.mockClear();
  screen.replace.mockClear();
  screen.width = 360;
  screen.header = { name: "Racha de terça", role: "admin", activeMembers: 14 };
  screen.inviteBaseUrl = "https://sacou.example/c";
  screen.notes = null;
});

describe("Nova rodada is for who organizes", () => {
  test("shown for who can create, and it opens screen 20", () => {
    const [pill] = named(render(listOf([], true)), "PillButton");
    expect(pill?.props.label).toBe("Nova rodada");
    (pill?.props.onPress as () => void)();
    expect(screen.push).toHaveBeenCalledWith(createRoundHref("g1"));
  });

  test.each(["scorekeeper", "player"] as const)("hidden for %s", (role) => {
    screen.header = { ...screen.header, role };
    expect(named(render(listOf([], false)), "PillButton")).toHaveLength(0);
  });

  test("hidden while the role is unknown", () => {
    screen.header = { name: undefined, role: undefined, activeMembers: undefined };
    expect(named(render({ kind: "loading" }), "PillButton")).toHaveLength(0);
  });
});

describe("where a round leads", () => {
  test("an open or live round opens screen 06, an ended one the summary", () => {
    const now = START + HOUR_MS;
    const found = render(
      listOf([round("open", now + DAY_MS), round("ended", START - DAY_MS)], false, now),
    );
    const pressables = named(found, "Pressable").filter(
      (item) => item.props.accessibilityRole === "link",
    );
    expect(pressables).toHaveLength(2);
    (pressables[0]?.props.onPress as () => void)();
    (pressables[1]?.props.onPress as () => void)();
    expect(screen.push).toHaveBeenNthCalledWith(1, roundHref("g1", "open"));
    expect(screen.push).toHaveBeenNthCalledWith(2, summaryHref("g1", "ended"));
  });
});

describe("a canceled round", () => {
  test("a canceled past round still opens screen 06, never the summary", () => {
    const now = START + HOUR_MS;
    const found = render(
      listOf([round("gone", START - DAY_MS, { status: "canceled" })], false, now),
    );
    const [row] = named(found, "Pressable").filter(
      (item) => item.props.accessibilityRole === "link",
    );
    (row?.props.onPress as () => void)();
    expect(screen.push).toHaveBeenCalledWith(roundHref("g1", "gone"));
  });
});

describe("the states of the screen", () => {
  test("loading shows the indicator and no list", () => {
    const found = render({ kind: "loading" });
    expect(named(found, "LoadingState")).toHaveLength(1);
    expect(
      named(found, "Pressable").filter((item) => item.props.accessibilityRole === "link"),
    ).toHaveLength(0);
  });

  test("an error offers Tentar de novo, that retries", () => {
    const retry = vi.fn();
    const [empty] = named(render({ kind: "error", retry }), "EmptyState");
    const [action] = empty?.props.actions as readonly { label: string; onPress: () => void }[];
    expect(action?.label).toBe("Tentar de novo");
    action?.onPress();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  test("an empty list speaks to the organizer and to the player", () => {
    const organizer = named(render(listOf([], true)), "EmptyState")[0];
    expect(organizer?.props.body).toBe("Marque a próxima em Nova rodada.");
    const player = named(render(listOf([], false)), "EmptyState")[0];
    expect(player?.props.body).toBe("Quando a organização marcar uma rodada, ela aparece aqui.");
  });

  test("only upcoming: Recentes does not show", () => {
    const found = render(listOf([round("a", START + DAY_MS)], false));
    expect(texts(found)).toContain("Próximas");
    expect(texts(found)).not.toContain("Recentes");
  });

  test("only recent: Próximas says there is no round", () => {
    const found = render(listOf([round("a", START - DAY_MS)], false, START));
    expect(texts(found)).toContain("Nenhuma rodada marcada.");
    expect(texts(found)).toContain("Recentes");
  });

  test("the section titles are headers", () => {
    const found = render(
      listOf([round("a", START + DAY_MS), round("b", START - DAY_MS)], false, START),
    );
    const headers = named(found, "Text").filter(
      (item) => item.props.accessibilityRole === "header",
    );
    expect(headers.map((item) => item.props.children)).toEqual([
      "Racha de terça",
      "Próximas",
      "Recentes",
    ]);
  });

  test("the back button goes to the groups list", () => {
    const [back] = named(render({ kind: "loading" }), "BackBar");
    expect(back?.props.fallbackHref).toBe(groupsHref);
  });

  test("GroupRoundsContent is a plain switch over the model", () => {
    expect(
      named(
        expand(GroupRoundsContent({ model: { kind: "loading" }, onOpen: vi.fn() })),
        "LoadingState",
      ),
    ).toHaveLength(1);
  });
});

describe("the row of a round (accessibility and layout)", () => {
  const item = groupRoundsView("g1", [round("a", START + DAY_MS)], START).upcoming[0];

  test("is a link with date, state and venue as its label", () => {
    if (item === undefined) throw new Error("no item");
    const [row] = named(expand(GroupRoundRow({ item, onOpen: vi.fn() })), "Pressable");
    expect(row?.props.accessibilityRole).toBe("link");
    expect(row?.props.accessibilityLabel).toBe("Qui, 19/11, Aberta, Ginásio Sesc");
  });

  test.each([280, 360, 480])(
    "keeps the 44 floor at %i dp wide (no width in the style)",
    (width) => {
      screen.width = width;
      if (item === undefined) throw new Error("no item");
      const [row] = named(expand(GroupRoundRow({ item, onOpen: vi.fn() })), "Pressable");
      const style = row?.props.style as { minHeight: number; width?: unknown };
      expect(style.minHeight).toBeGreaterThanOrEqual(44);
      expect(style.width).toBeUndefined();
    },
  );
});

const buttonLabels = (found: readonly Found[]) =>
  named(found, "Button").map((item) => item.props.label);
const pressLabelled = (found: readonly Found[], label: string) => {
  (
    named(found, "Pressable").find((item) => item.props.accessibilityLabel === label)?.props
      .onPress as () => void
  )();
};

describe("the shortcuts of the group screen (S1)", () => {
  test("the role goes beside Voltar and the name of the group has its own line under it", () => {
    const found = render(listOf([round("a", START + DAY_MS)], true));
    expect(named(found, "BackBar")[0]?.props.title).toBe("Você é admin");
    expect(named(found, "BackBar")[0]?.props.look).toBe("label");
    expect(texts(found)).toContain("Racha de terça");
    expect(texts(found).filter((text) => text === "Você é admin")).toHaveLength(0);
  });

  test("a long name fills a line of its own, with nothing beside it", () => {
    screen.header = { ...screen.header, name: "Racha de vôlei da galera do prédio azul" };
    const found = render(listOf([], true));
    const title = named(found, "Text").find(
      (item) => item.props.children === "Racha de vôlei da galera do prédio azul",
    );
    expect(title?.props.accessibilityRole).toBe("header");
  });

  test("Membros says the count and opens screen 19; Como jogamos opens screen 18", () => {
    const found = render(listOf([round("a", START + DAY_MS)], true));
    pressLabelled(found, "Membros, 14 no grupo");
    pressLabelled(found, "Como jogamos, regras, dia, horário e local");
    expect(screen.push).toHaveBeenNthCalledWith(1, groupMembersHref("g1"));
    expect(screen.push).toHaveBeenNthCalledWith(2, groupSettingsHref("g1"));
  });

  test("while the group loads Membros has no number, and a failed rounds list keeps the shortcuts", () => {
    screen.header = { name: undefined, role: undefined, activeMembers: undefined };
    const found = render({ kind: "error", retry: vi.fn() });
    const labels = named(found, "Pressable").map((item) => item.props.accessibilityLabel);
    expect(labels).toContain("Membros");
    expect(labels).toContain("Como jogamos, regras, dia, horário e local");
    expect(texts(found).join(" ")).not.toContain("0 no grupo");
    expect(named(found, "BackBar")[0]?.props.title).toBe("Rodadas");
    expect(texts(found)).toContain("Rodadas");
  });

  test("the shortcuts are for every role; Convidar para o grupo only for Admin and Co-admin", () => {
    const rounds = [round("a", START + DAY_MS)];
    expect(buttonLabels(render(listOf(rounds, true)))).toEqual(["Convidar para o grupo"]);
    screen.header = { ...screen.header, role: "coAdmin" };
    expect(buttonLabels(render(listOf(rounds, true)))).toEqual(["Convidar para o grupo"]);
    for (const role of ["scorekeeper", "player"] as GroupRole[]) {
      screen.header = { ...screen.header, role };
      const found = render(listOf(rounds, false));
      expect(buttonLabels(found)).toEqual([]);
      expect(named(found, "Pressable").map((item) => item.props.accessibilityLabel)).toContain(
        "Membros, 14 no grupo",
      );
    }
  });

  test("Convidar para o grupo is an outline button and opens screen 19d", () => {
    const [invite] = named(render(listOf([round("a", START + DAY_MS)], true)), "Button");
    expect(invite?.props.variant).toBe("outline");
    (invite?.props.onPress as () => void)();
    expect(screen.push).toHaveBeenCalledWith(groupInviteHref("g1"));
  });

  test("a build without the invite base has no invite button", () => {
    screen.inviteBaseUrl = null;
    expect(buttonLabels(render(listOf([round("a", START + DAY_MS)], true)))).toEqual([]);
  });
});

describe("the card Grupo criado (S2)", () => {
  const created = () => {
    screen.header = { name: "Racha de terça", role: "admin", activeMembers: 1 };
    return render(listOf([], true));
  };

  test("1 member and no round: the card, with one button of each name", () => {
    const found = created();
    expect(named(found, "FirstStepsCard")).toHaveLength(1);
    expect(buttonLabels(found)).toEqual(["Convidar para o grupo", "Nova rodada"]);
    expect(named(found, "PillButton")).toHaveLength(0);
    expect(texts(found)).toContain("Grupo criado. Agora:");
  });

  test("the principal button is the invite; Nova rodada is the outline one", () => {
    const [invite, newRound] = named(created(), "Button");
    expect(invite?.props.variant).toBeUndefined();
    expect(newRound?.props.variant).toBe("outline");
    (invite?.props.onPress as () => void)();
    (newRound?.props.onPress as () => void)();
    expect(screen.push).toHaveBeenNthCalledWith(1, groupInviteHref("g1"));
    expect(screen.push).toHaveBeenNthCalledWith(2, createRoundHref("g1"));
  });

  test("a second member or a first round takes the card away and brings the top button back", () => {
    screen.header = { name: "Racha", role: "admin", activeMembers: 2 };
    const found = render(listOf([], true));
    expect(named(found, "FirstStepsCard")).toHaveLength(0);
    expect(named(found, "PillButton")).toHaveLength(1);
    expect(buttonLabels(found)).toEqual(["Convidar para o grupo"]);
    screen.header = { name: "Racha", role: "admin", activeMembers: 1 };
    const withRound = render(listOf([round("c", START - DAY_MS, { status: "canceled" })], true));
    expect(named(withRound, "FirstStepsCard")).toHaveLength(0);
  });

  test("no card while the rounds load or fail, and none for Placar or Jogador", () => {
    screen.header = { name: "Racha", role: "admin", activeMembers: 1 };
    expect(named(render({ kind: "loading" }), "FirstStepsCard")).toHaveLength(0);
    expect(named(render({ kind: "error", retry: vi.fn() }), "FirstStepsCard")).toHaveLength(0);
    screen.header = { name: "Racha", role: "scorekeeper", activeMembers: 1 };
    expect(named(render(listOf([], false)), "FirstStepsCard")).toHaveLength(0);
  });
});

describe("Ajustes do grupo closes the group screen (S4)", () => {
  test("after the rounds, with the role and the name of the cache; Como jogamos opens screen 18", () => {
    const found = render(listOf([round("a", START + DAY_MS)], true));
    const names = found.map((item) => item.name);
    expect(names.indexOf("GroupAdjustments")).toBeGreaterThan(names.lastIndexOf("GroupRoundRow"));
    const [section] = named(found, "GroupAdjustments");
    expect(section?.props.role).toBe("admin");
    expect(section?.props.name).toBe("Racha de terça");
    (section?.props.onRules as () => void)();
    expect(screen.push).toHaveBeenCalledWith(groupSettingsHref("g1"));
  });

  test("Excluir and Denunciar close the section (S9), with the group's name and role; deleting goes to Grupos", () => {
    const found = render(listOf([round("a", START + DAY_MS)], true));
    const names = found.map((item) => item.name);
    expect(names.indexOf("GroupEndActions")).toBeGreaterThan(names.indexOf("GroupAdjustments"));
    const [actions] = named(found, "GroupEndActions");
    expect(actions?.props).toMatchObject({
      groupId: "g1",
      groupName: "Racha de terça",
      role: "admin",
    });
    (actions?.props.onDeleted as () => void)();
    expect(screen.replace).toHaveBeenCalledWith(groupsHref);
  });

  test("it shows in the state Grupo criado too, and leaving goes back to tab Grupos", () => {
    screen.header = { name: "Racha", role: "player", activeMembers: 1 };
    const [section] = named(render(listOf([], false)), "GroupAdjustments");
    (section?.props.onLeft as () => void)();
    expect(screen.replace).toHaveBeenCalledWith(groupsHref);
  });
});

describe("the draw notes on the group screen (S10, criterion 61)", () => {
  const rounds = [round("a", START + DAY_MS)];

  test("Notas do sorteio · 1 para conferir, below the invite, opening 19b of the group", () => {
    screen.notes = 1;
    const found = render(listOf(rounds, true));
    const [row] = named(found, "NotesEntryRow");
    expect(texts(found)).toContain("Notas do sorteio · 1 para conferir");
    const pressable = named(found, "Pressable").find(
      (item) => item.props.accessibilityLabel === "Notas do sorteio, 1 para conferir",
    );
    expect(pressable).toBeDefined();
    (row?.props.onPress as () => void)();
    expect(screen.push).toHaveBeenCalledWith(groupRatingsHref("g1"));
    const order = found.map((item) => item.name);
    expect(order.indexOf("NotesEntryRow")).toBeGreaterThan(order.indexOf("Button"));
  });

  test("nothing to check, or not for who looks: no row", () => {
    screen.notes = null;
    expect(named(render(listOf(rounds, true)), "NotesEntryRow")).toEqual([]);
  });
});
