import { describe, expect, test } from "vitest";

import type { Member } from "../../../services/api/sacou-api";
import { isOnlyYou, membersSections } from "./members-sections";
import { member } from "./members.test.fixture";

const regular = (id: string, extra: Partial<Member> = {}) =>
  member(id, "player", { memberType: "regular", ...extra });
const dropIn = (id: string, extra: Partial<Member> = {}) => member(id, "player", extra);
const noAccount = (id: string) => member(id, "player", { hasAccount: false });

const titlesOf = (members: readonly Member[], regularsEnabled: boolean, organizes = true) =>
  membersSections({ members, regularsEnabled, organizes }).map((section) => section.title);

describe("the sections of screen 19 (criterion 14)", () => {
  test("regulars on: 9 mensalistas, 4 avulsos and 1 without account make three sections", () => {
    const list = [
      ...Array.from({ length: 9 }, (_, index) => regular(`r${String(index)}`)),
      ...Array.from({ length: 4 }, (_, index) => dropIn(`d${String(index)}`)),
      noAccount("g"),
    ];
    expect(titlesOf(list, true)).toEqual([
      "Mensalistas (9)",
      "Avulsos (4)",
      "Sem conta no app (1)",
    ]);
  });

  test("nobody without account: that section is not drawn; no avulso: neither", () => {
    expect(titlesOf([regular("a"), dropIn("b")], true)).toEqual(["Mensalistas (1)", "Avulsos (1)"]);
    expect(titlesOf([regular("a"), regular("b")], true)).toEqual(["Mensalistas (2)"]);
  });

  test("regulars off: 5 with account and 1 without make 'No grupo' and 'Sem conta no app'", () => {
    const list = [regular("a"), dropIn("b"), dropIn("c"), dropIn("d"), dropIn("e"), noAccount("g")];
    expect(titlesOf(list, false)).toEqual(["No grupo (5)", "Sem conta no app (1)"]);
  });

  test("inside a section the order is you, Admin, Co-admin, Placar, Jogador, who joined first", () => {
    const list = [
      regular("late", { joinedAt: "2026-11-01T12:00:00Z" }),
      member("adm", "admin", { memberType: "regular" }),
      regular("early", { joinedAt: "2026-09-01T12:00:00Z" }),
      regular("me", { isMe: true }),
    ];
    const [section] = membersSections({ members: list, regularsEnabled: true, organizes: true });
    expect(section?.members.map((each) => each.memberId)).toEqual(["me", "adm", "early", "late"]);
  });

  test("a guest is never in 'Avulsos', whatever type the row carries", () => {
    const guest = member("g", "player", { hasAccount: false, memberType: "regular" });
    expect(titlesOf([dropIn("a"), guest], true, false)).toEqual([
      "Avulsos (1)",
      "Sem conta no app (1)",
    ]);
  });
});

describe("a group without mensalistas (criterion 15)", () => {
  const onlyDropIns = [dropIn("a"), dropIn("b")];

  test("the organizer sees 'Mensalistas (0)' with how to fill it", () => {
    const [first] = membersSections({
      members: onlyDropIns,
      regularsEnabled: true,
      organizes: true,
    });
    expect(first).toMatchObject({
      title: "Mensalistas (0)",
      emptyHint: "Ninguém é mensalista ainda. Toque na pessoa para mudar.",
    });
    expect(first?.members).toEqual([]);
  });

  test("a player sees no empty section", () => {
    expect(titlesOf(onlyDropIns, true, false)).toEqual(["Avulsos (2)"]);
  });

  test("with the regulars off the sentence never shows", () => {
    const sections = membersSections({
      members: onlyDropIns,
      regularsEnabled: false,
      organizes: true,
    });
    expect(sections.map((section) => section.key)).toEqual(["all"]);
  });
});

describe("the state 'Só você' (criterion 15a)", () => {
  test("the one row has no section title, with the regulars on or off", () => {
    const me = [regular("me", { isMe: true })];
    expect(titlesOf(me, true, false)).toEqual([null]);
    expect(titlesOf(me, false, false)).toEqual([null]);
  });

  test("one member, you: alone", () => {
    expect(isOnlyYou([regular("me", { isMe: true })])).toBe(true);
  });

  test("two members, or one without account next to you: not alone", () => {
    expect(isOnlyYou([regular("me", { isMe: true }), dropIn("b")])).toBe(false);
    expect(isOnlyYou([regular("me", { isMe: true }), noAccount("g")])).toBe(false);
  });
});
