import { describe, expect, test } from "vitest";

import type { GroupRole, MemberLevel } from "../../../services/api/sacou-api";
import { member } from "./members.test.fixture";
import { notesEntry, pendingCount, pendingInRound, type NotesEntryInput } from "./notes-entry";

function level(memberId: string, reviewed: boolean): MemberLevel {
  return { memberId, adminLevel: reviewed ? 3 : null, reviewed, suggestedLevel: null };
}

const base: NotesEntryInput = {
  role: "admin",
  drawEnabled: true,
  activeMembers: 14,
  pending: 1,
};

describe("the line of the draw notes on the group screen and the strip of 19 (criteria 61 and 64)", () => {
  test.each<[string, Partial<NotesEntryInput>, number | null]>([
    ["1 pending", {}, 1],
    ["3 pending", { pending: 3 }, 3],
    ["0 pending", { pending: 0 }, null],
    ["the draw off", { drawEnabled: false, pending: 3 }, null],
    ["1 member, the admin's own note pending", { activeMembers: 1 }, null],
    ["2 members, 1 pending", { activeMembers: 2 }, 1],
    ["the notes loading or failed", { pending: undefined }, null],
    ["the settings loading or failed", { drawEnabled: undefined }, null],
    ["the group loading", { activeMembers: undefined, role: undefined }, null],
  ])("%s", (_name, change, expected) => {
    expect(notesEntry({ ...base, ...change })).toBe(expected);
  });

  test.each<[GroupRole, number | null]>([
    ["admin", 1],
    ["coAdmin", 1],
    ["scorekeeper", null],
    ["player", null],
  ])("as %s", (role, expected) => {
    expect(notesEntry({ ...base, role })).toBe(expected);
  });
});

describe("the pending notes", () => {
  const members = [
    member("j", "admin", { isMe: true }),
    member("b", "player"),
    member("l", "player", { hasAccount: false }),
  ];
  const levels = [level("j", true), level("b", false), level("l", false)];

  test("counted only once both reads arrived; who has no account counts", () => {
    expect(pendingCount(members, levels)).toBe(2);
    expect(pendingCount(undefined, levels)).toBeUndefined();
    expect(pendingCount(members, undefined)).toBeUndefined();
  });
});

describe("the pending notes of a round (criterion 67)", () => {
  const confirmedIds = Array.from({ length: 14 }, (_, index) => `m${String(index)}`);
  const members = [
    ...confirmedIds.map((memberId, index) =>
      member(memberId, "player", { hasAccount: index !== 0 }),
    ),
    member("out", "player"),
  ];
  const pendingIds = ["m0", "m1", "m2", "m3", "out"];
  const levels = members.map((one) => level(one.memberId, !pendingIds.includes(one.memberId)));

  test("14 confirmed, 4 pending among them (1 without an account); a pending one off the list does not count", () => {
    const pending = pendingInRound(members, levels, confirmedIds);
    expect(pending.map((one) => one.memberId)).toEqual(["m0", "m1", "m2", "m3"]);
  });

  test("everybody checked: nobody", () => {
    const checked = members.map((one) => level(one.memberId, true));
    expect(pendingInRound(members, checked, confirmedIds)).toEqual([]);
  });

  test("a confirmed id without a row in the members is not counted", () => {
    expect(pendingInRound(members, levels, ["ghost", "m1"]).map((one) => one.memberId)).toEqual([
      "m1",
    ]);
  });
});
