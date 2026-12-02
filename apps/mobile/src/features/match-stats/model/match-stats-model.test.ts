import { describe, expect, test } from "vitest";

import type { MatchStats, MatchTeamStats, MyMatch } from "../../../services/api/sacou-api";
import {
  matchCaptionOf,
  matchStatsModelOf,
  scorePathsOf,
  tallyFigureOf,
  viewBoxOf,
} from "./match-stats-model";

const TEAM_A: MatchTeamStats = {
  points: 25,
  longestRun: 5,
  serve: { rallies: 30, won: 18 },
  reception: { rallies: 16, won: 7 },
  rotations: null,
  pointsByKind: null,
};
const TEAM_B: MatchTeamStats = {
  points: 21,
  longestRun: 3,
  serve: { rallies: 16, won: 9 },
  reception: { rallies: 30, won: 12 },
  rotations: null,
  pointsByKind: null,
};

const STATS: MatchStats = {
  matchId: "m1",
  roundId: "r1",
  modality: "indoor-6x6",
  winner: "a",
  individualPoints: false,
  sets: [{ pointsA: 2, pointsB: 1, rallies: ["a", "b", "a"] }],
  teams: { a: TEAM_A, b: TEAM_B },
  me: null,
};

const MATCH: MyMatch = {
  groupId: "g1",
  groupName: "Racha de terça",
  roundId: "r1",
  matchId: "m1",
  startsAt: "2026-11-24T23:00:00Z",
  localDate: "2026-11-24",
  side: "a",
  pointsFor: 25,
  pointsAgainst: 21,
  result: "win",
  onCourt: true,
  plusMinus: null,
  canOpen: true,
};

describe("the figures of screen 'Partida' (R105 S2, criterion 11)", () => {
  test("won of rallies and the rounded percent; no percent without a rally", () => {
    expect(tallyFigureOf({ won: 18, rallies: 30 })).toBe("18 de 30 · 60%");
    expect(tallyFigureOf({ won: 2, rallies: 3 })).toBe("2 de 3 · 67%");
    expect(tallyFigureOf({ won: 0, rallies: 0 })).toBe("0 de 0");
  });

  test("the outcome names the side that won, or says there was none", () => {
    expect(matchStatsModelOf(STATS).outcome).toBe("Vitória do time Laranja");
    expect(matchStatsModelOf({ ...STATS, winner: "b" }).outcome).toBe("Vitória do time Azul");
    expect(matchStatsModelOf({ ...STATS, winner: null }).outcome).toBe("Sem vencedor");
  });

  test("each set has its number, team A's points first and a chart as tall as its highest score", () => {
    const [set] = matchStatsModelOf(STATS).sets;
    expect(set).toMatchObject({ title: "1º set", score: "2 × 1", width: 3, height: 2 });
    expect(set?.chartLabel).toBe("Evolução do placar do 1º set: A Laranja 2, B Azul 1");
    expect(matchStatsModelOf({ ...STATS, sets: [] }).sets).toEqual([]);
  });

  test("the chart follows each side's points rally by rally, from 0", () => {
    const [a, b] = scorePathsOf(["a", "b", "a"]);
    expect(a?.points.map(({ y }) => y)).toEqual([0, 1, 1, 2]);
    expect(b?.points.map(({ y }) => y)).toEqual([0, 0, 1, 1]);
    expect(a?.points.map(({ x }) => x)).toEqual([0, 1, 2, 3]);
  });

  test("the grid of the chart has a margin on every edge, so a line on the edge is not cut", () => {
    const [x, y, width, height] = viewBoxOf(25, 20).split(" ").map(Number);
    expect([x, y, width, height].map((value) => Math.round((value ?? 0) * 100) / 100)).toEqual([
      -1, -0.8, 27, 21.6,
    ]);
  });

  test("the teams are compared by the longest run, the serve and the reception, A first", () => {
    const comparisons = matchStatsModelOf(STATS).comparisons;
    expect(comparisons.map((comparison) => comparison.title)).toEqual([
      "Maior sequência de pontos",
      "Pontos no saque",
      "Pontos na recepção",
    ]);
    expect(comparisons.map((comparison) => comparison.figures.map((team) => team.figure))).toEqual([
      ["5 pontos", "3 pontos"],
      ["18 de 30 · 60%", "9 de 16 · 56%"],
      ["7 de 16 · 44%", "12 de 30 · 40%"],
    ]);
    expect(comparisons[0]?.figures.map((team) => team.label)).toEqual(["A Laranja", "B Azul"]);
  });
});

describe("the blocks that depend on the round (R105 S2, criteria 14 to 16)", () => {
  test("no rotation block when both teams had it off (sand, a team without six)", () => {
    expect(matchStatsModelOf(STATS).rotations).toBeNull();
  });

  test("with a team's rotation on, one line per rotation; a team with it off is left out", () => {
    const rotations = [
      { index: 1, rallies: 6, won: 4 },
      { index: 6, rallies: 2, won: 0 },
    ];
    const model = matchStatsModelOf({
      ...STATS,
      teams: { a: { ...TEAM_A, rotations }, b: TEAM_B },
    });
    expect(model.rotations).toHaveLength(1);
    expect(model.rotations?.[0]?.lines).toEqual([
      { key: "1", label: "Rotação 1", figure: "4 de 6 · 67%" },
      { key: "6", label: "Rotação 6", figure: "0 de 2 · 0%" },
    ]);
    const none = matchStatsModelOf({
      ...STATS,
      teams: { a: { ...TEAM_A, rotations: [] }, b: TEAM_B },
    });
    expect(none.rotations?.[0]?.note).toBe("Nenhum rali com rotação.");
  });

  test("'De onde vieram os pontos' only with 'Pontos individuais' on, with the coverage (m9)", () => {
    expect(matchStatsModelOf(STATS).points).toBeNull();
    const kinds = { attack: 10, block: 2, ace: 3, other: 0, opponentError: 6, unattributed: 4 };
    const model = matchStatsModelOf({
      ...STATS,
      individualPoints: true,
      teams: {
        a: { ...TEAM_A, pointsByKind: kinds },
        b: {
          ...TEAM_B,
          pointsByKind: {
            ...kinds,
            attack: 21,
            block: 0,
            ace: 0,
            opponentError: 0,
            unattributed: 0,
          },
        },
      },
    });
    const [a, b] = model.points ?? [];
    expect(a?.note).toBe('21 de 25 pontos marcados no "De quem foi?"');
    expect(b?.note).toBe('21 de 21 pontos marcados no "De quem foi?"');
    expect(a?.lines.map((line) => [line.label, line.figure])).toEqual([
      ["Ataque", "10"],
      ["Bloqueio", "2"],
      ["Ace", "3"],
      ["Outro", "0"],
      ["Erro do adversário", "6"],
      ["Sem resposta", "4"],
    ]);
  });

  test("one point is singular in the coverage", () => {
    const kinds = { attack: 0, block: 0, ace: 0, other: 0, opponentError: 0, unattributed: 1 };
    const model = matchStatsModelOf({
      ...STATS,
      individualPoints: true,
      teams: {
        a: { ...TEAM_A, points: 1, pointsByKind: kinds },
        b: { ...TEAM_B, pointsByKind: null },
      },
    });
    expect(model.points?.map((team) => team.note)).toEqual([
      '0 de 1 ponto marcado no "De quem foi?"',
    ]);
  });
});

describe("the caption under the title (criterion 20)", () => {
  test("the day and the group, from the person's list of matches", () => {
    const report = { year: 2026, matches: [MATCH] };
    expect(matchCaptionOf(report, "m1")).toBe("ter., 24 de nov. · Racha de terça");
    expect(matchCaptionOf(report, "other")).toBeNull();
    expect(matchCaptionOf(undefined, "m1")).toBeNull();
  });
});
