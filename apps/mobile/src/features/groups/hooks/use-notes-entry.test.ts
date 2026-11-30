import { beforeEach, describe, expect, test, vi } from "vitest";

import type { GroupRole } from "../../../services/api/sacou-api";
import { member } from "../model/members.test.fixture";
import { useNotesEntry } from "./use-notes-entry";

interface Reads {
  membersEnabled: boolean[];
  levelsEnabled: boolean[];
  drawEnabled: boolean;
  activeMembers: number | undefined;
  settingsLoaded: boolean;
  levelsLoaded: boolean;
}

const reads = vi.hoisted((): Reads => ({
  membersEnabled: [],
  levelsEnabled: [],
  drawEnabled: true,
  activeMembers: 3,
  settingsLoaded: true,
  levelsLoaded: true,
}));

vi.mock("../queries/use-group-queries", () => ({
  useGroup: () => ({
    data: reads.activeMembers === undefined ? undefined : { activeMembers: reads.activeMembers },
  }),
  useGroupSettings: () => ({
    data: reads.settingsLoaded ? { settings: { draw: { enabled: reads.drawEnabled } } } : undefined,
  }),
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
      data:
        enabled && reads.levelsLoaded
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
  reads.activeMembers = 3;
  reads.settingsLoaded = true;
  reads.levelsLoaded = true;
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

  test("1 member, the admin own note pending: no line (criterion 61)", () => {
    reads.activeMembers = 1;
    expect(useNotesEntry("g", "admin")).toBeNull();
  });

  test("2 members: the line shows", () => {
    reads.activeMembers = 2;
    expect(useNotesEntry("g", "admin")).toBe(1);
  });

  test("the levels still loading or failed, the settings loading, the group loading: never a line", () => {
    reads.levelsLoaded = false;
    expect(useNotesEntry("g", "admin")).toBeNull();
    reads.levelsLoaded = true;
    reads.settingsLoaded = false;
    expect(useNotesEntry("g", "admin")).toBeNull();
    reads.settingsLoaded = true;
    reads.activeMembers = undefined;
    expect(useNotesEntry("g", "admin")).toBeNull();
  });
});
