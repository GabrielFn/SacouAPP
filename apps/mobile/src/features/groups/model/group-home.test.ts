import { describe, expect, test } from "vitest";

import type { GroupRole } from "../../../services/api/sacou-api";
import {
  groupFirstSteps,
  groupScreenButtons,
  membersShortcutCount,
  membersShortcutLabel,
  roleLine,
} from "./group-home";

const ROLES: readonly GroupRole[] = ["admin", "coAdmin", "scorekeeper", "player"];

describe("the card 'Grupo criado' (criteria 10 to 13)", () => {
  test.each([
    ["1 member and no round", 1, 0, true],
    ["2 members and no round", 2, 0, false],
    ["1 member and 1 round (even a canceled one)", 1, 1, false],
  ])("admin with %s: %s", (_name, activeMembers, roundCount, shown) => {
    expect(groupFirstSteps({ role: "admin", activeMembers, roundCount })).toBe(shown);
  });

  test("only Admin and Co-admin see it, in the four roles", () => {
    expect(ROLES.map((role) => groupFirstSteps({ role, activeMembers: 1, roundCount: 0 }))).toEqual(
      [true, true, false, false],
    );
  });

  test("a read that is loading or failed shows no card, so it never appears and goes away", () => {
    expect(groupFirstSteps({ role: "admin", activeMembers: undefined, roundCount: 0 })).toBe(false);
    expect(groupFirstSteps({ role: "admin", activeMembers: 1, roundCount: undefined })).toBe(false);
    expect(groupFirstSteps({ role: undefined, activeMembers: 1, roundCount: 0 })).toBe(false);
  });

  test("it leaves by itself when the first guest joins or the first round is made", () => {
    const created = { role: "admin", activeMembers: 1, roundCount: 0 } as const;
    expect(groupFirstSteps(created)).toBe(true);
    expect(groupFirstSteps({ ...created, activeMembers: 2 })).toBe(false);
    expect(groupFirstSteps({ ...created, roundCount: 1 })).toBe(false);
  });
});

describe("one button with each name (criterion 11)", () => {
  const BASE_URL = "https://sacou.example/c";
  const buttons = (role: GroupRole | undefined, activeMembers: number, roundCount: number) =>
    groupScreenButtons({ role, activeMembers, roundCount, inviteBaseUrl: BASE_URL });

  test("the card shows: no '+ Nova rodada' and no outside 'Convidar para o grupo'", () => {
    expect(buttons("admin", 1, 0)).toEqual({
      firstSteps: true,
      newRoundPill: false,
      inviteButton: false,
      cardInvite: true,
    });
  });

  test("without the card, Admin and Co-admin have both; Placar and Jogador have none", () => {
    const normal = { firstSteps: false, newRoundPill: true, inviteButton: true, cardInvite: true };
    expect(buttons("admin", 2, 0)).toEqual(normal);
    expect(buttons("coAdmin", 14, 3)).toEqual(normal);
    const none = { firstSteps: false, newRoundPill: false, inviteButton: false, cardInvite: false };
    expect(buttons("scorekeeper", 14, 3)).toEqual(none);
    expect(buttons("player", 1, 0)).toEqual(none);
    expect(buttons(undefined, 2, 0)).toEqual(none);
  });

  test("a build without the invite link base keeps the invite out of both places", () => {
    const input = { role: "admin", activeMembers: 1, roundCount: 0, inviteBaseUrl: null } as const;
    expect(groupScreenButtons(input)).toMatchObject({ inviteButton: false, cardInvite: false });
    expect(groupScreenButtons({ ...input, activeMembers: 2 })).toMatchObject({
      newRoundPill: true,
      inviteButton: false,
    });
  });
});

describe("the shortcut Membros (criteria 1 and 4)", () => {
  test("says the count of the group", () => {
    expect(membersShortcutCount(1)).toBe("1 no grupo");
    expect(membersShortcutCount(14)).toBe("14 no grupo");
    expect(membersShortcutLabel(14)).toBe("Membros, 14 no grupo");
  });

  test("while the group loads it has no number, never '0 no grupo'", () => {
    expect(membersShortcutCount(undefined)).toBeNull();
    expect(membersShortcutLabel(undefined)).toBe("Membros");
  });
});

test("the line under the title says the role of who looks", () => {
  expect(ROLES.map(roleLine)).toEqual([
    "Você é admin",
    "Você é co-admin",
    "Você é placar",
    "Você é jogador",
  ]);
});
