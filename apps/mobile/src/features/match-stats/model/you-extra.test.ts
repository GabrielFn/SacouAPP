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

describe("youOf extras (R105 S3, criterion 21)", () => {
  test("a bench player shows no numbers even with serves and points set", () => {
    const you = youOf({ ...PLAYED, onCourt: false });
    expect(you?.lines).toEqual([]);
    expect(you?.accessibilityLabel).not.toMatch(/\d/);
  });

  test("with rotation off the serve lines are absent, with it on they are present", () => {
    expect(Object.keys(figures({ ...PLAYED, serves: null, servePointsWon: null }))).not.toContain(
      "serves",
    );
    expect(Object.keys(figures(PLAYED))).toEqual(expect.arrayContaining(["serves", "servePoints"]));
  });

  test("side b is the other team", () => {
    expect(youOf({ ...PLAYED, side: "b" })?.team.label).not.toBe(youOf(PLAYED)?.team.label);
  });

  test("a zero balance reads 0", () => {
    expect(figures({ ...PLAYED, plusMinus: 0 })["plusMinus"]).toBe("0");
  });
});
