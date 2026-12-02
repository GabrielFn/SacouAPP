import { describe, expect, test } from "vitest";

import type { MyMatch, MyMatches } from "../../../services/api/sacou-api";
import { trendOf } from "./trend";

let sequence = 0;

function match(
  roundId: string,
  result: MyMatch["result"],
  plusMinus: number | null,
  localDate = "2026-11-24",
): MyMatch {
  sequence += 1;
  return {
    groupId: "g1",
    groupName: "Racha",
    roundId,
    matchId: `x${String(sequence)}`,
    startsAt: `${localDate}T23:00:00Z`,
    localDate,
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

describe("trendOf extras (R105 S3, criterion 23)", () => {
  test("two matches of the same round are one round", () => {
    const trend = trendOf(report([match("r1", "win", 1), match("r1", "win", 1)]));
    expect(trend?.rounds).toBe(1);
    expect(trend?.line.startsWith("Última rodada: 2 partidas")).toBe(true);
  });

  test("exactly five rounds says 'Últimas 5 rodadas'; six cuts the oldest with all its matches", () => {
    const five = ["r1", "r2", "r3", "r4", "r5"].flatMap((id) => [
      match(id, "win", 2),
      match(id, "loss", -1),
    ]);
    expect(trendOf(report(five))?.line).toBe(
      "Últimas 5 rodadas: 10 partidas, 50% de vitórias, saldo +5",
    );
    const six = [...five, match("r6", "win", 100), match("r6", "win", 100)];
    const trend = trendOf(report(six));
    expect(trend?.rounds).toBe(5);
    expect(trend?.matches).toBe(10);
    expect(trend?.line).toContain("saldo +5");
  });

  test("a round across the year boundary counts by round, not by date", () => {
    const trend = trendOf(
      report([
        match("r2", "win", 1, "2026-01-02"),
        match("r1", "loss", -3, "2025-12-31"),
        match("r1", "win", 1, "2025-12-31"),
      ]),
    );
    expect(trend?.rounds).toBe(2);
    expect(trend?.line).toBe("Últimas 2 rodadas: 3 partidas, 67% de vitórias, saldo −1");
  });

  test("one match with a null balance hides the balance of the whole line", () => {
    const trend = trendOf(report([match("r1", "win", 4), match("r1", "win", null)]));
    expect(trend?.line).toBe("Última rodada: 2 partidas, 100% de vitórias");
  });

  test("a negative total uses the real minus sign", () => {
    expect(trendOf(report([match("r1", "loss", -2)]))?.line).toContain("saldo −2");
  });

  test("one match reads 'partida' (singular), two read 'partidas'", () => {
    expect(trendOf(report([match("r1", "win", 1)]))?.line).toContain("1 partida,");
    expect(trendOf(report([match("r1", "win", 1), match("r1", "win", 1)]))?.line).toContain(
      "2 partidas,",
    );
  });
});
