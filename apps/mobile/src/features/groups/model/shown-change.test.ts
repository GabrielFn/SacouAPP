import { describe, expect, test } from "vitest";

import { memberActions } from "./member-actions";
import { member } from "./members.test.fixture";
import { shownRole, shownSheet, shownType } from "./shown-change";

const me = member("me", "admin", { isMe: true });
const other = member("o", "player");
const sheetOfOther = memberActions(me, other, [me, other]);

describe("the pending write is shown before the server answers", () => {
  test("the role being saved wins over the cached one, only for its member", () => {
    expect(shownRole(other, { memberId: "o", role: "coAdmin" })).toBe("coAdmin");
    expect(shownRole(other, { memberId: "x", role: "coAdmin" })).toBe("player");
    expect(shownRole(other, null)).toBe("player");
  });

  test("the type being saved wins over the cached one", () => {
    expect(shownType(other, { memberId: "o", memberType: "dropIn" })).toBe("dropIn");
    expect(shownType(other, null)).toBe(other.memberType);
  });

  test("the sheet marks the new role as current and the old one as enabled", () => {
    const sheet = shownSheet(sheetOfOther, { memberId: "o", role: "coAdmin" });
    const current = sheet?.roles?.filter((chip) => chip.state === "current");
    expect(current).toEqual([{ role: "coAdmin", state: "current" }]);
    expect(sheet?.roles?.find((chip) => chip.role === "player")?.state).toBe("enabled");
  });

  test("without a write, or for another member, the sheet is the cached one", () => {
    expect(shownSheet(sheetOfOther, null)).toBe(sheetOfOther);
    expect(shownSheet(sheetOfOther, { memberId: "x", role: "admin" })).toBe(sheetOfOther);
    expect(shownSheet(null, { memberId: "o", role: "admin" })).toBeNull();
  });
});
