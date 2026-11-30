import { describe, expect, expectTypeOf, it } from "vitest";

import type { RoundSummary } from "../../../services/api/sacou-api";
import { groupRoundsView, type GroupRoundItem } from "./group-rounds";
import { roundCardModel, type RoundCardModel } from "./round-cards";

const START = Date.parse("2026-11-19T20:00:00Z");
const NAME_FIELDS = ["name", "groupName", "title"] as const;

const round: RoundSummary = {
  roundId: "r1",
  seriesId: null,
  localDate: "2026-11-19",
  localTime: "17:00",
  startsAt: new Date(START).toISOString(),
  endsAt: new Date(START + 3_600_000).toISOString(),
  venue: "Ginásio Sesc",
  status: "scheduled",
  capacity: 12,
  goingCount: 3,
  waitlistCount: 0,
  me: { status: null, position: null },
};

describe("the round models carry no group name (E6.12, criterion 7)", () => {
  it("the types have no field for it", () => {
    expectTypeOf<RoundCardModel>().not.toHaveProperty("name");
    expectTypeOf<RoundCardModel>().not.toHaveProperty("groupName");
    expectTypeOf<GroupRoundItem>().not.toHaveProperty("name");
    expectTypeOf<GroupRoundItem>().not.toHaveProperty("groupName");
  });

  it("the built card and item have no such key either", () => {
    const card = roundCardModel("g", round);
    const [item] = groupRoundsView("g", [round], START - 1).upcoming;
    expect(item).toBeDefined();
    for (const field of NAME_FIELDS) {
      expect(Object.keys(card)).not.toContain(field);
      expect(Object.keys(item ?? {})).not.toContain(field);
    }
  });
});
