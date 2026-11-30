import { beforeEach, describe, expect, test, vi } from "vitest";

import type { GroupRole, MemberLevel } from "../../../services/api/sacou-api";
import { member } from "../model/members.test.fixture";
import { useMembersScreen } from "./use-members-screen";

interface World {
  role: string;
  activeMembers: number | undefined;
  drawEnabled: boolean | undefined;
  levels: readonly MemberLevel[] | undefined;
  levelsAsked: boolean[];
}

const world = vi.hoisted((): World => ({
  role: "admin",
  activeMembers: 3,
  drawEnabled: true,
  levels: undefined,
  levelsAsked: [],
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useReducer: (_reducer: unknown, initial: unknown) => [initial, vi.fn()],
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    data: [member("a", "admin", { isMe: true }), member("b", "player"), member("c", "player")],
  }),
  useMutation: () => ({ isPending: false, isError: false, isSuccess: false, mutate: vi.fn() }),
  useQueryClient: () => ({}),
}));
vi.mock("../../../services/services-context", () => ({
  useServices: () => ({ sacouApi: {}, inviteLinkStore: {} }),
}));
vi.mock("../queries/group-queries", () => ({ groupMembersQuery: () => ({}) }));
vi.mock("../queries/use-group-queries", () => ({
  useGroup: () => ({
    data: { role: world.role, activeMembers: world.activeMembers },
  }),
  useGroupSettings: () => ({
    data:
      world.drawEnabled === undefined
        ? undefined
        : {
            settings: {
              draw: { enabled: world.drawEnabled },
              attendance: { regularsEnabled: true },
            },
          },
  }),
  useMemberLevels: (_groupId: string, enabled: boolean) => {
    world.levelsAsked.push(enabled);
    return { data: enabled ? world.levels : undefined };
  },
}));

const run = useMembersScreen;
const pendingB: readonly MemberLevel[] = [
  { memberId: "a", adminLevel: 3, reviewed: true, suggestedLevel: null },
  { memberId: "b", adminLevel: null, reviewed: false, suggestedLevel: 4 },
  { memberId: "c", adminLevel: null, reviewed: false, suggestedLevel: null },
];

beforeEach(() => {
  world.role = "admin";
  world.activeMembers = 3;
  world.drawEnabled = true;
  world.levels = pendingB;
  world.levelsAsked = [];
});

describe("the strip of the draw notes on screen 19 (E6.12, criteria 64 and 65)", () => {
  test("the draw on, 3 members, 2 pending: the strip counts 2", () => {
    expect(run("g").pendingCount).toBe(2);
  });

  test("1 member with the own note pending: no strip", () => {
    world.activeMembers = 1;
    expect(run("g").pendingCount).toBe(0);
  });

  test("2 members: the strip shows", () => {
    world.activeMembers = 2;
    expect(run("g").pendingCount).toBe(2);
  });

  test("the draw off, or the settings still loading: no strip", () => {
    world.drawEnabled = false;
    expect(run("g").pendingCount).toBe(0);
    world.drawEnabled = undefined;
    expect(run("g").pendingCount).toBe(0);
  });

  test("the levels still loading or failed: no strip", () => {
    world.levels = undefined;
    expect(run("g").pendingCount).toBe(0);
  });

  test.each<[GroupRole]>([["scorekeeper"], ["player"]])(
    "%s: no strip and the levels never asked",
    (role) => {
      world.role = role;
      expect(run("g").pendingCount).toBe(0);
      expect(world.levelsAsked.every((asked) => !asked)).toBe(true);
    },
  );
});
