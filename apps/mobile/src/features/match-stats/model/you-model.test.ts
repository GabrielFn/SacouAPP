import { describe, expect, test } from "vitest";

import type { MatchStats } from "../../../services/api/sacou-api";
import { youOf } from "./match-stats-model";

type Me = NonNullable<MatchStats["me"]>;

const PLAYED: Me = {
  side: "a",
  onCourt: true,
  plusMinus: 4,
  serves: 6,
  servePointsWon: 4,
  pointsByKind: { attack: 4, block: 1, ace: 2, other: 0 },
};

function figures(me: Me): Record<string, string> {
  return Object.fromEntries(youOf(me)?.lines.map((line) => [line.key, line.figure]) ?? []);
}

describe("youOf (R105 S3, criterion 21)", () => {
  test("not in a team: no card", () => {
    expect(youOf(null)).toBeNull();
  });

  test("a player: team, status, plus/minus, serves and points by kind", () => {
    const you = youOf(PLAYED);
    expect(you?.status).toBe("Em quadra");
    expect(you?.note).toBeNull();
    expect(you?.team.label).toBe("A Laranja");
    expect(figures(PLAYED)).toEqual({
      plusMinus: "+4",
      serves: "6",
      servePoints: "4 de 6 · 67%",
      pointsByKind: "Ataques 4 · Bloqueios 1 · Aces 2 · Outros 0",
    });
  });

  test("a negative balance uses the real minus sign", () => {
    expect(figures({ ...PLAYED, plusMinus: -3 })["plusMinus"]).toBe("−3");
  });

  test("no rotation: no serve lines", () => {
    const lines = figures({ ...PLAYED, serves: null, servePointsWon: null });
    expect(Object.keys(lines)).toEqual(["plusMinus", "pointsByKind"]);
  });

  test("no individual points: the by-kind part is hidden", () => {
    expect(Object.keys(figures({ ...PLAYED, pointsByKind: null }))).toEqual([
      "plusMinus",
      "serves",
      "servePoints",
    ]);
  });

  test("a libero has 0 serves and 0 of 0 points", () => {
    expect(figures({ ...PLAYED, serves: 0, servePointsWon: 0 })["servePoints"]).toBe("0 de 0");
  });

  test("a bench player: says so and shows no numbers", () => {
    const you = youOf({ ...PLAYED, onCourt: false, plusMinus: 0 });
    expect(you?.status).toBe("No banco");
    expect(you?.note).toBe("Você não entrou em quadra");
    expect(you?.lines).toEqual([]);
  });
});
