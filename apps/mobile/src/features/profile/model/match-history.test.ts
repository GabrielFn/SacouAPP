import { describe, expect, test } from "vitest";

import type { MyMatch, MyMatches } from "../../../services/api/sacou-api";
import {
  MATCHES_ON_THE_TAB,
  matchDayOf,
  matchLineOf,
  matchRoundsOf,
  matchesSectionOf,
  roundCaptionOf,
  tabCaptionOf,
} from "./match-history";

function match(overrides: Partial<MyMatch> = {}): MyMatch {
  return {
    groupId: "g1",
    groupName: "Racha de terça",
    roundId: "r1",
    matchId: "m1",
    startsAt: "2026-11-24T23:00:00Z",
    localDate: "2026-11-24",
    side: "b",
    pointsFor: 12,
    pointsAgainst: 15,
    result: "loss",
    onCourt: true,
    plusMinus: null,
    canOpen: true,
    ...overrides,
  };
}

function report(matches: readonly MyMatch[]): MyMatches {
  return { year: 2026, matches: [...matches] };
}

describe("a line of 'Suas partidas' (R105, criterion 3)", () => {
  test("A won 15×12 and the person was in B: 'Derrota', '12 × 15', the group", () => {
    const line = matchLineOf(match());
    expect([line.resultLabel, line.score, line.group, line.bench, line.locked]).toEqual([
      "Derrota",
      "12 × 15",
      "Racha de terça",
      null,
      false,
    ]);
    expect(tabCaptionOf(line)).toBe("ter., 24 de nov. · Racha de terça");
    expect(line.accessibilityLabel).toBe("Derrota, 12 a 15, ter., 24 de nov., Racha de terça");
  });

  test("R105 S4, criterion 27: the +/− of the match on the line, '+3' and '−2'; none on the bench", () => {
    const won = matchLineOf(match({ plusMinus: 3 }));
    expect(won.balance).toBe("+3");
    expect(won.accessibilityLabel).toBe(
      "Derrota, 12 a 15, saldo +3, ter., 24 de nov., Racha de terça",
    );
    expect(matchLineOf(match({ plusMinus: -2 })).balance).toBe("−2");
    expect(matchLineOf(match({ plusMinus: 0 })).balance).toBe("0");
    expect(matchLineOf(match({ plusMinus: 0, onCourt: false })).balance).toBeNull();
    expect(matchLineOf(match({ plusMinus: null })).balance).toBeNull();
  });

  test("a manual end without a rally: 'Sem vencedor', '0 × 0'; a win: 'Vitória'", () => {
    const undecided = matchLineOf(match({ result: "undecided", pointsFor: 0, pointsAgainst: 0 }));
    expect([undecided.resultLabel, undecided.score]).toEqual(["Sem vencedor", "0 × 0"]);
    expect(
      matchLineOf(match({ result: "win", pointsFor: 25, pointsAgainst: 20 })).resultLabel,
    ).toBe("Vitória");
  });

  test("never on the court in a rally: 'No banco' under the line, on the tab and on the screen", () => {
    const line = matchLineOf(match({ onCourt: false }));
    expect(tabCaptionOf(line)).toBe("ter., 24 de nov. · Racha de terça · No banco");
    expect(roundCaptionOf(line)).toBe("No banco");
    expect(roundCaptionOf(matchLineOf(match()))).toBeNull();
  });

  test("a group the person left: 'Grupo que você saiu' and locked (criterion 5)", () => {
    const line = matchLineOf(match({ groupName: null, canOpen: false }));
    expect([line.group, line.locked]).toEqual(["Grupo que você saiu", true]);
  });

  test.each([
    ["2026-11-24", "ter., 24 de nov."],
    ["2026-05-03", "dom., 3 de maio"],
    ["2026-01-01", "qui., 1 de jan."],
    ["2026-02-30", "2026-02-30"],
  ])("the day %s reads %s", (localDate, expected) => {
    expect(matchDayOf(localDate)).toBe(expected);
  });
});

describe("the section of the 'Eu' tab (criteria 1 and 9)", () => {
  const many = (count: number) =>
    Array.from({ length: count }, (_, index) => match({ matchId: `m${String(index)}` }));

  test("no list yet or a season without a match: no section", () => {
    expect(matchesSectionOf(undefined)).toBeNull();
    expect(matchesSectionOf(report([]))).toBeNull();
  });

  test("ten matches: all of them, no 'Ver todas'", () => {
    const section = matchesSectionOf(report(many(MATCHES_ON_THE_TAB)));
    expect(section?.lines).toHaveLength(MATCHES_ON_THE_TAB);
    expect(section?.hasMore).toBe(false);
  });

  test("eleven: the first ten in the order of the server, and 'Ver todas'", () => {
    const section = matchesSectionOf(report(many(MATCHES_ON_THE_TAB + 1)));
    expect(section?.lines.map((line) => line.key)).toEqual(
      many(MATCHES_ON_THE_TAB).map((item) => `r1:${item.matchId}`),
    );
    expect(section?.hasMore).toBe(true);
  });
});

describe("the screen 'Suas partidas' groups by round (criterion 2)", () => {
  test("each round once, titled by its day and group, in the order of the server", () => {
    const rounds = matchRoundsOf(
      report([
        match({ matchId: "m3" }),
        match({ matchId: "m2" }),
        match({
          roundId: "r0",
          matchId: "m1",
          localDate: "2026-11-17",
          groupName: null,
          canOpen: false,
        }),
      ]),
    );
    expect(rounds.map((round) => [round.title, round.lines.map((line) => line.key)])).toEqual([
      ["ter., 24 de nov. · Racha de terça", ["r1:m3", "r1:m2"]],
      ["ter., 17 de nov. · Grupo que você saiu", ["r0:m1"]],
    ]);
  });

  test("no match: no round", () => {
    expect(matchRoundsOf(report([]))).toEqual([]);
  });
});
