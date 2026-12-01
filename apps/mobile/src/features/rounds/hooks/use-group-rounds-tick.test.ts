import { beforeEach, describe, expect, test, vi } from "vitest";

import type { RoundSummary } from "../../../services/api/sacou-api";
import { useGroupRounds } from "./use-group-rounds";

const START = Date.parse("2026-11-19T20:00:00Z");
const HOUR_MS = 3_600_000;

const probe = vi.hoisted(() => ({
  focused: true,
  now: 0,
  scheduler: { name: "fake-scheduler" },
  tick: vi.fn(),
  rounds: { data: [] as unknown[], isError: false, refetch: vi.fn(), dataUpdatedAt: 0 },
}));

vi.mock("expo-router", () => ({ useIsFocused: () => probe.focused }));
vi.mock("../../../services/services-context", () => ({
  useServices: () => ({ scheduler: probe.scheduler }),
}));
vi.mock("../../summary/hooks/use-minute-tick", () => ({
  useMinuteTick: (scheduler: unknown, active: boolean) => {
    probe.tick(scheduler, active);
    return probe.now;
  },
}));
vi.mock("../../../services/api/use-online", () => ({ useOnline: () => true }));
vi.mock("../queries/use-round-queries", () => ({ useRounds: () => probe.rounds }));
vi.mock("../../groups/queries/use-group-queries", () => ({ useMyGroups: () => ({ data: [] }) }));

const aRound: RoundSummary = {
  roundId: "r1",
  seriesId: null,
  localDate: "2026-11-19",
  localTime: "17:00",
  startsAt: new Date(START).toISOString(),
  endsAt: new Date(START + HOUR_MS).toISOString(),
  venue: "Ginásio",
  status: "scheduled",
  capacity: 12,
  goingCount: 3,
  waitlistCount: 0,
  me: { status: null, position: null },
};

const idsOf = (section: readonly { card: { roundId: string } }[]) =>
  section.map((item) => item.card.roundId);

function useView() {
  const model = useGroupRounds("g1");
  if (model.kind !== "list") throw new Error("expected a list");
  return model.view;
}

describe("useGroupRounds: the per-minute redraw", () => {
  beforeEach(() => {
    probe.focused = true;
    probe.now = START + 1;
    probe.tick.mockClear();
    probe.rounds = { data: [aRound], isError: false, refetch: vi.fn(), dataUpdatedAt: 0 };
  });

  test("the tick runs on the injected scheduler while the screen is focused", () => {
    useView();
    expect(probe.tick).toHaveBeenCalledWith(probe.scheduler, true);
  });

  test("the tick stops when the screen loses focus", () => {
    probe.focused = false;
    useView();
    expect(probe.tick).toHaveBeenCalledWith(probe.scheduler, false);
  });

  test("the list is built from the minute clock: the round moves to Recentes when the minute turns", () => {
    const before = useView();
    expect(idsOf(before.recent)).toEqual([]);
    probe.now = START + HOUR_MS;
    const after = useView();
    expect(idsOf(after.recent)).toEqual(["r1"]);
  });
});
