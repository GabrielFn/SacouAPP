import { describe, expect, test } from "vitest";

import type { MyMatch, MyMatches } from "../../../services/api/sacou-api";
import { trendOf } from "./trend";

let sequence = 0;

function match(roundId: string, result: MyMatch["result"], plusMinus: number | null): MyMatch {
  sequence += 1;
  return {
    groupId: "g1",
    groupName: "Racha",
    roundId,
    matchId: `m${String(sequence)}`,
    startsAt: "2026-11-24T23:00:00Z",
    localDate: "2026-11-24",
    side: "a",
    pointsFor: 25,
    pointsAgainst: 20,
    result,
    onCourt: true,
    plusMinus,
    canOpen: true,
  };
}

const report = (matches: readonly MyMatch[]): MyMatches => ({ year: 2026, matches: [...matches] });

describe("trendOf (R105 S3, criterion 23)", () => {
  test("nothing: no line", () => {
    expect(trendOf(undefined)).toBeNull();
    expect(trendOf(report([]))).toBeNull();
  });

  test("fewer than five rounds says how many", () => {
    const trend = trendOf(
      report([match("r1", "win", 3), match("r1", "loss", -1), match("r2", "win", 2)]),
    );
    expect(trend?.line).toBe("Últimas 2 rodadas: 3 partidas, 67% de vitórias, saldo +4");
  });

  test("one round reads in the singular", () => {
    expect(trendOf(report([match("r1", "win", 1)]))?.line).toBe(
      "Última rodada: 1 partida, 100% de vitórias, saldo +1",
    );
  });

  test("only the five most recent rounds count", () => {
    const rounds = ["r1", "r2", "r3", "r4", "r5", "r6"].map((id) => match(id, "win", 1));
    const trend = trendOf(report(rounds));
    expect(trend?.rounds).toBe(5);
    expect(trend?.matches).toBe(5);
  });

  test("without the balance of every match the line has no balance (waits for S4)", () => {
    const trend = trendOf(report([match("r1", "win", null), match("r1", "loss", null)]));
    expect(trend?.line).toBe("Última rodada: 2 partidas, 50% de vitórias");
  });

  test("a match without winner is not a win", () => {
    expect(trendOf(report([match("r1", "undecided", 0)]))?.line).toContain("0% de vitórias");
  });
});
