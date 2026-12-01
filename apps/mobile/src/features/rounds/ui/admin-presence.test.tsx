import type { ReactElement, ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

import type { Group, Round } from "../../../services/api/sacou-api";
import { withLeaf } from "../../groups/model/settings-patch";
import type { RoundScreenModel } from "../hooks/use-round-screen";
import {
  attendanceRound,
  attendanceSettings,
  BEFORE,
  goingOf,
  ME,
  memberOf,
} from "../model/attendance.test.fixture";
import { roundSettingsOf } from "../model/round-detail";
import { adminPresence } from "../model/round-screen-view";
import { AdminRoundScreen } from "./AdminRoundScreen";
import { OrganizerPresence, PresenceCard } from "./PresenceCard";
import { PresenceFooter } from "./PresenceFooter";

vi.mock("react-native", () => ({ View: "View", Pressable: "Pressable", Text: "Text" }));
vi.mock("expo-router", () => ({ useRouter: () => ({ push: () => undefined }) }));
vi.mock("../../../theme/theme-context", () => ({ useTheme: () => ({ tokens: { spacing: {} } }) }));
vi.mock("../../court/hooks/use-round-court-entry", () => ({
  useRoundCourtEntry: () => ({
    available: true,
    label: "Abrir quadra",
    notice: null,
    open: () => undefined,
  }),
}));
vi.mock("../../../ui/BackBar", () => ({ BackBar: () => null }));
vi.mock("../../../ui/Button", () => ({ Button: () => null }));
vi.mock("../../../ui/ConfirmSheet", () => ({ ConfirmSheet: function ConfirmSheet() {} }));
vi.mock("../../../ui/ErrorStrip", () => ({ ErrorStrip: () => null }));
vi.mock("../../../ui/Screen", () => ({ Screen: () => null }));
vi.mock("../../../ui/Text", () => ({ Text: () => null }));
vi.mock("../../../ui/BottomSheet", () => ({ BottomSheet: () => null }));
vi.mock("../../../ui/Icons", () => ({ PlusIcon: () => null, CheckIcon: () => null }));
vi.mock("../../../ui/MenuIcons", () => ({ ShareIcon: () => null }));
vi.mock("./RoundChips", () => ({ RoundChips: () => null }));
vi.mock("./RoundHeading", () => ({ RoundHeading: () => null }));
vi.mock("./RoundStatsPanel", () => ({ RoundStatsPanel: () => null }));

type Element = ReactElement<Record<string, unknown>>;

/** Every element of the tree, our own components expanded only when asked by name. */
function all(node: ReactNode, expand: readonly string[] = []): readonly Element[] {
  if (Array.isArray(node)) return node.flatMap((child: ReactNode) => all(child, expand));
  if (node === null || typeof node !== "object" || !("props" in node)) return [];
  const element = node as Element;
  const type = element.type as { name?: string } | string;
  const name = typeof type === "string" ? type : type.name;
  const inner =
    typeof element.type === "function" && name !== undefined && expand.includes(name)
      ? (element.type as (props: unknown) => ReactNode)(element.props)
      : (element.props.children as ReactNode);
  return [element, ...all(inner, expand)];
}

const typed = (elements: readonly Element[], type: unknown) =>
  elements.filter((element) => element.type === type);

const ADMIN = { groupId: "g", name: "Racha", role: "admin" } as Group;
const members = [memberOf(ME, "Eu", { role: "admin", memberType: "regular" })];

function modelOf(extra: Partial<RoundScreenModel> = {}): RoundScreenModel {
  return {
    state: { sheet: { kind: "none" }, copyNote: "none", shareNote: "none" },
    dispatch: vi.fn(),
    respond: vi.fn(),
    now: BEFORE,
    responding: false,
    removing: false,
    errorText: null,
    ...extra,
  } as unknown as RoundScreenModel;
}

function screen06(round: Round, model = modelOf()) {
  return AdminRoundScreen({
    groupId: "g",
    group: ADMIN,
    round,
    settings: roundSettingsOf(round),
    members,
    model,
  });
}

const bodyOf = (tree: ReactNode) => all(tree).find((element) => "presence" in element.props);
/** What the slot of the card draws: the expanded `AdminPresence`, or `null`. */
function presenceOf(tree: ReactNode): Element | null {
  const slot = bodyOf(tree)?.props.presence as Element;
  return (slot.type as (props: unknown) => Element | null)(slot.props);
}

describe("the card Sua presença of who organizes (criteria 27 and 30)", () => {
  const off = withLeaf(attendanceSettings(), "attendance.enabled", false);
  const offRound = attendanceRound({
    settings: { schemaVersion: 1, layer: null, resolved: off, sources: {} },
  });

  test.each([
    ["open, attendance on", attendanceRound(), BEFORE, true],
    ["attendance off", offRound, BEFORE, false],
    ["canceled", attendanceRound({ status: "canceled" }), BEFORE, false],
    ["over", attendanceRound(), Date.parse("2026-11-06T05:00:00Z"), false],
  ] as const)("%s → card %s", (_case, round, now, shown) => {
    const card = adminPresence(round, roundSettingsOf(round), members, now);
    expect(card !== null).toBe(shown);
  });

  test("06 puts the card in the body, above the list, with the buttons of screen 26", () => {
    const model = modelOf();
    const presence = presenceOf(screen06(attendanceRound(), model)) as Element;
    expect(presence.type).toBe(OrganizerPresence);
    expect(presence.props.onRespond).toBe(model.respond);
    expect(presence.props.actions).toMatchObject({ kind: "answer", canGo: true });
    const inner = all(OrganizerPresence(presence.props as never));
    expect(typed(inner, PresenceCard)).toHaveLength(1);
    expect(typed(inner, PresenceFooter)).toHaveLength(1);
  });

  test("the footer of 06 keeps only Abrir quadra and Sortear times (criterion 29)", () => {
    const tree = screen06(attendanceRound()) as Element;
    const footer = all(tree.props.footer as ReactNode, ["RoundFooter"]);
    const labels = footer.map((element) => element.props.label).filter(Boolean);
    expect(labels).toEqual(["Abrir quadra", "Sortear times"]);
  });

  test("no card in a canceled round", () => {
    expect(presenceOf(screen06(attendanceRound({ status: "canceled" })))).toBeNull();
  });
});

describe("leaving the list asks first, as on screen 26 (criterion 31)", () => {
  const going = attendanceRound({
    going: [goingOf(ME, 1, "regular")],
    goingCount: 1,
    me: { memberId: ME, status: "going", position: 1, regularPosition: 1 },
  });

  test("Não vou mais asks; the confirmation answers notGoing through model.respond", () => {
    const dispatch = vi.fn();
    const model = modelOf({ dispatch, state: { sheet: { kind: "leave" } } as never });
    const tree = screen06(going, model);
    const presence = presenceOf(tree) as Element;
    (presence.props.onAskLeave as () => void)();
    expect(dispatch).toHaveBeenCalledWith({ type: "leave-asked" });
    const [sheet] = all(tree, ["AdminLeaveSheet", "LeaveListSheet"]).filter(
      (element) => element.props.title === "Sair da lista?",
    );
    expect(sheet?.props.visible).toBe(true);
    (sheet?.props.onConfirm as () => void)();
    expect(model.respond).toHaveBeenCalledWith("notGoing");
  });
});
