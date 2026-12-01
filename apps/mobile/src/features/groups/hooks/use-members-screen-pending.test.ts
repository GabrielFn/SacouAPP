import { beforeEach, describe, expect, test, vi } from "vitest";

import { member } from "../model/members.test.fixture";
import { useMembersScreen } from "./use-members-screen";

interface Write {
  isPending: boolean;
  variables?: unknown;
  mutate: ReturnType<typeof vi.fn>;
}

const world = vi.hoisted(() => ({
  calls: 0,
  role: null as Write | null,
  type: null as Write | null,
}));

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useReducer: (_reducer: unknown, initial: object) => [{ ...initial, sheetMemberId: "b" }, vi.fn()],
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    data: [member("a", "admin", { isMe: true }), member("b", "player")],
  }),
  useMutation: () => {
    const index = world.calls % 6;
    world.calls += 1;
    if (index === 0) return world.role;
    if (index === 1) return world.type;
    return { isPending: false, isError: false, isSuccess: false, mutate: vi.fn() };
  },
  useQueryClient: () => ({}),
}));
vi.mock("../../../services/services-context", () => ({
  useServices: () => ({ sacouApi: {}, inviteLinkStore: {} }),
}));
vi.mock("../queries/group-queries", () => ({ groupMembersQuery: () => ({}) }));
vi.mock("../queries/use-group-queries", () => ({
  useGroup: () => ({ data: { role: "admin", activeMembers: 2 } }),
  useGroupSettings: () => ({ data: undefined }),
  useMemberLevels: () => ({ data: undefined }),
}));

const idle = (): Write => ({ isPending: false, mutate: vi.fn() });
const target = member("b", "player");
const run = useMembersScreen;

describe("members screen: the change shows at once and is not sent twice", () => {
  beforeEach(() => {
    world.calls = 0;
    world.role = idle();
    world.type = idle();
  });

  test("a pending role shows as the current chip of the sheet", () => {
    world.role = {
      isPending: true,
      variables: { target, role: "coAdmin" },
      mutate: vi.fn(),
    };
    const chips = run("g1").sheet?.roles ?? [];
    expect(chips.filter((chip) => chip.state === "current").map((chip) => chip.role)).toEqual([
      "coAdmin",
    ]);
  });

  test("a pending type shows as the type of the sheet", () => {
    world.type = {
      isPending: true,
      variables: { target, memberType: "regular" },
      mutate: vi.fn(),
    };
    expect(run("g1").sheet?.target.memberType).toBe("regular");
  });

  test("repeated taps on the role being saved send nothing; another role is sent", () => {
    const role = {
      isPending: true,
      variables: { target, role: "coAdmin" },
      mutate: vi.fn(),
    };
    world.role = role;
    const model = run("g1");
    model.changeRole(target, "coAdmin");
    model.changeRole(target, "coAdmin");
    expect(role.mutate).not.toHaveBeenCalled();
    model.changeRole(target, "player");
    expect(role.mutate).toHaveBeenCalledTimes(1);
  });

  test("repeated taps on the type being saved send nothing", () => {
    const type = {
      isPending: true,
      variables: { target, memberType: "regular" },
      mutate: vi.fn(),
    };
    world.type = type;
    const model = run("g1");
    model.changeType(target, "regular");
    model.changeType(target, "regular");
    expect(type.mutate).not.toHaveBeenCalled();
    model.changeType(target, "dropIn");
    expect(type.mutate).toHaveBeenCalledTimes(1);
  });

  test("with nothing pending, the cached role is the base: same role sends nothing, another is sent", () => {
    const role = world.role as Write;
    const model = run("g1");
    model.changeRole(target, "player");
    expect(role.mutate).not.toHaveBeenCalled();
    model.changeRole(target, "coAdmin");
    expect(role.mutate).toHaveBeenCalledTimes(1);
  });

  test("a pending write of another member does not change this one", () => {
    world.role = {
      isPending: true,
      variables: { target: member("a", "admin"), role: "coAdmin" },
      mutate: vi.fn(),
    };
    expect(run("g1").sheet?.target.role).toBe("player");
  });
});
