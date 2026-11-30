import { beforeEach, describe, expect, test, vi } from "vitest";

import type { GroupRole } from "../../../services/api/sacou-api";
import { member } from "../model/members.test.fixture";
import { useNotesEntry } from "./use-notes-entry";

const reads = vi.hoisted(() => ({
  membersEnabled: [] as boolean[],
  levelsEnabled: [] as boolean[],
  drawEnabled: true,
}));

vi.mock("../queries/use-group-queries", () => ({
  useGroup: () => ({ data: { activeMembers: 3 } }),
  useGroupSettings: () => ({ data: { settings: { draw: { enabled: reads.drawEnabled } } } }),
  useGroupMembers: (_groupId: string, enabled: boolean) => {
    reads.membersEnabled.push(enabled);
    return {
      data: enabled
        ? [member("a", "admin"), member("b", "player"), member("c", "player")]
        : undefined,
    };
  },
  useMemberLevels: (_groupId: string, enabled: boolean) => {
    reads.levelsEnabled.push(enabled);
    return {
      data: enabled
        ? [
            { memberId: "a", adminLevel: 3, reviewed: true, suggestedLevel: null },
            { memberId: "b", adminLevel: null, reviewed: false, suggestedLevel: 4 },
          ]
        : undefined,
    };
  },
}));

beforeEach(() => {
  reads.membersEnabled = [];
  reads.levelsEnabled = [];
  reads.drawEnabled = true;
});

describe("the draw notes of the group screen read only for who rates (ADR 0047)", () => {
  test.each<[GroupRole, number | null, boolean]>([
    ["admin", 1, true],
    ["coAdmin", 1, true],
    ["scorekeeper", null, false],
    ["player", null, false],
  ])("as %s: %s, the members and the levels asked: %s", (role, expected, asked) => {
    expect(useNotesEntry("g", role)).toBe(expected);
    expect(reads.levelsEnabled).toEqual([asked]);
    expect(reads.membersEnabled).toEqual([asked]);
  });

  test("the role still loading asks nothing", () => {
    expect(useNotesEntry("g", undefined)).toBeNull();
    expect(reads.levelsEnabled).toEqual([false]);
  });

  test("the draw off: no line", () => {
    reads.drawEnabled = false;
    expect(useNotesEntry("g", "admin")).toBeNull();
  });
});
