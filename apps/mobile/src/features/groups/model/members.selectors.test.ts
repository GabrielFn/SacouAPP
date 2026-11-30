import { describe, expect, test } from "vitest";

import {
  canManageInvites,
  joinedText,
  memberRowModel,
  membersHeader,
  shortDay,
  sortMembers,
  typeNoticeOf,
} from "./members.selectors";
import { member } from "./members.test.fixture";

const NOON = "T12:00:00Z";
/** 29/11/2026, 15:00 in the time zone of the test run: the rows read the days in the phone's zone. */
const NOW = new Date(2026, 10, 29, 15).getTime();

/** The instant `days` days before `NOW`, at 08:00 local, as the API sends it. */
function daysAgo(days: number, hour = 8): string {
  return new Date(2026, 10, 29 - days, hour).toISOString();
}

describe("the order of the members", () => {
  const list = [
    member("p1", "player", { joinedAt: `2026-10-01${NOON}`, memberType: "regular" }),
    member("s", "scorekeeper", { memberType: "regular" }),
    member("p0", "player", { joinedAt: `2026-09-01${NOON}`, memberType: "regular" }),
    member("me", "player", { isMe: true, memberType: "regular" }),
    member("a", "admin", { memberType: "regular" }),
    member("c", "coAdmin", { memberType: "regular" }),
  ];

  test("you first, then Admin, Co-admin, Placar, Jogador, and who joined first", () => {
    expect(sortMembers(list).map((each) => each.memberId)).toEqual([
      "me",
      "a",
      "c",
      "s",
      "p0",
      "p1",
    ]);
  });

  test("only who manages invites may invite", () => {
    expect(canManageInvites("admin")).toBe(true);
    expect(canManageInvites("coAdmin")).toBe(true);
    expect(canManageInvites("scorekeeper")).toBe(false);
    expect(canManageInvites("player")).toBe(false);
  });
});

describe("a row before the names", () => {
  test("your own row says Você, with the Admin badge and no type", () => {
    const model = memberRowModel(member("me", "admin", { isMe: true, memberType: "regular" }), NOW);
    expect(model).toMatchObject({
      title: "Você",
      badge: { label: "Admin", look: "admin" },
      detail: "você",
      dashedAvatar: false,
      optionsLabel: "Suas opções",
    });
  });

  test("another row says since when, in the short Portuguese month", () => {
    const model = memberRowModel(
      member("p", "scorekeeper", { joinedAt: `2026-10-12${NOON}` }),
      NOW,
    );
    expect(model.title).toBe("Membro desde 12 out");
    expect(model.detail).toBe("");
    expect(model.badge).toEqual({ label: "Placar", look: "scorekeeper" });
    expect(model.optionsLabel).toBe("Opções de membro desde 12 out");
  });

  test("a guest without an account has the yellow badge and the dashed avatar", () => {
    const model = memberRowModel(member("g", "player", { hasAccount: false }), NOW);
    expect(model.badge).toEqual({ label: "Sem conta", look: "noAccount" });
    expect(model.dashedAvatar).toBe(true);
  });

  test("Jogador has no badge (question 282)", () => {
    expect(memberRowModel(member("p", "player"), NOW).badge).toBeNull();
    expect(memberRowModel(member("c", "coAdmin"), NOW).badge).toEqual({
      label: "Co-admin",
      look: "coAdmin",
    });
  });

  test("the header names the group and the role", () => {
    expect(membersHeader("Racha de terça", "admin")).toBe("Racha de terça · você é admin");
    expect(membersHeader("Racha", "coAdmin")).toBe("Racha · você é co-admin");
  });

  test("every month has its short name", () => {
    const months = Array.from({ length: 12 }, (_, index) =>
      shortDay(`2026-${String(index + 1).padStart(2, "0")}-15${NOON}`),
    );
    expect(months.join(",")).toBe(
      "15 jan,15 fev,15 mar,15 abr,15 mai,15 jun,15 jul,15 ago,15 set,15 out,15 nov,15 dez",
    );
  });
});

describe("who joined in the last days (criterion 14a)", () => {
  test.each([
    [0, "entrou hoje"],
    [1, "entrou ontem"],
    [6, "entrou em 23/11"],
    [7, null],
    [8, null],
  ])("%s days ago reads %s", (days, expected) => {
    expect(joinedText(daysAgo(days), NOW)).toBe(expected);
  });

  test("the midnight decides, not the 24 hours: 23:59 yesterday is ontem, 00:01 today is hoje", () => {
    const justAfterMidnight = new Date(2026, 10, 29, 0, 1).getTime();
    expect(joinedText(new Date(2026, 10, 28, 23, 59).toISOString(), justAfterMidnight)).toBe(
      "entrou ontem",
    );
    expect(joinedText(new Date(2026, 10, 29, 0, 1).toISOString(), justAfterMidnight)).toBe(
      "entrou hoje",
    );
  });

  test("a row of a new member ends in the arrival, after positions and 'você'", () => {
    const davi = member("d", "player", {
      nickname: "Davi",
      primaryPosition: "outsideHitter",
      joinedAt: daysAgo(1),
    });
    expect(memberRowModel(davi, NOW).detail).toBe("Ponteiro · entrou ontem");
    const me = member("m", "admin", { isMe: true, joinedAt: daysAgo(0) });
    expect(memberRowModel(me, NOW).detail).toBe("você · entrou hoje");
  });

  test("an old member and a guest keep their line; the guest says where they came from", () => {
    const old = member("o", "player", { primaryPosition: "libero", joinedAt: daysAgo(30) });
    expect(memberRowModel(old, NOW).detail).toBe("Líbero");
    const leo = member("l", "player", {
      hasAccount: false,
      primaryPosition: "outsideHitter",
      joinedAt: daysAgo(1),
    });
    expect(memberRowModel(leo, NOW).detail).toBe("Ponteiro · entrou pelo WhatsApp");
  });
});

describe("a row with the names (E3.17, Membros.dc.html)", () => {
  test("João: Ponteiro · você", () => {
    const joao = member("j", "admin", {
      isMe: true,
      memberType: "regular",
      nickname: "João",
      primaryPosition: "outsideHitter",
    });
    expect(memberRowModel(joao, NOW)).toMatchObject({
      title: "João",
      initials: "JO",
      detail: "Ponteiro · você",
      optionsLabel: "Opções de João",
    });
  });

  test("Bia: the other positions in lower case, in the order of the API", () => {
    const bia = member("b", "player", {
      memberType: "regular",
      nickname: "Bia",
      primaryPosition: "outsideHitter",
      otherPositions: ["libero"],
    });
    expect(memberRowModel(bia, NOW).detail).toBe("Ponteiro · líbero");
  });

  test("any position reads Qualquer uma; no profile keeps the neutral avatar", () => {
    const any = member("a", "player", { nickname: "Ana", primaryPosition: "any" });
    expect(memberRowModel(any, NOW).detail).toBe("Qualquer uma");
    expect(memberRowModel(member("n", "player"), NOW).initials).toBeNull();
  });

  test.each([
    ["élan", "ÉL"],
    ["  42 bola", "42"],
    ["🏐 Rafa", "RA"],
    ["🏐🏐", null],
  ])("the initials of %s are %s", (nickname, initials) => {
    expect(memberRowModel(member("x", "player", { nickname }), NOW).initials).toBe(initials);
  });
});

test("the change of type is said with the name and the new type", () => {
  const joao = member("j", "player", { nickname: "Joao" });
  expect(typeNoticeOf({ target: joao, memberType: "regular" })).toBe("Joao agora é mensalista.");
  expect(typeNoticeOf({ target: joao, memberType: "dropIn" })).toBe("Joao agora é avulso.");
});
