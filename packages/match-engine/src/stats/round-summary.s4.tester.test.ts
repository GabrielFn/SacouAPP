import { FORMATION_CATALOG_VERSION } from "@sacou/volley-rules";
import { describe, expect, test } from "vitest";

import { attributePoint } from "../attributions/commands.js";
import type { PointAuthorship } from "../attributions/types.js";
import { CorrectionPlayer } from "../corrections/correction-player.test.fixture.js";
import { confirmSetEnd, startMatch, substitutePlayer } from "../score/commands.js";
import type {
  MatchStartedPayload,
  MemberId,
  ScoringRules,
  TeamRoster,
  TeamState,
} from "../score/types.js";
import { getRoundSummary } from "./round-summary.js";
import type { RoundSummary, RoundSummaryOptions } from "./types.js";

/** Expected values below were worked out by hand on paper (see each test), never read from the code. */
const SHORT_SET: ScoringRules = { bestOf: 1, pointsPerSet: 3, tieBreakPoints: null, winMargin: 2 };
const ID_DIGITS = 12;
const ON: RoundSummaryOptions = {
  modality: "indoor-6x6",
  mvpEnabled: false,
  mvpByStats: false,
  individualPoints: true,
};
const OFF: RoundSummaryOptions = { ...ON, individualPoints: false };

function idOf(prefix: string, n: number): MemberId {
  return `${prefix}000000-0000-4000-8000-${String(n).padStart(ID_DIGITS, "0")}`;
}
const ORANGE = [1, 2, 3, 4, 5, 6, 7].map((n) => idOf("a1", n));
const BLUE = [1, 2, 3, 4, 5, 6].map((n) => idOf("b1", n));
const [A1, A2, A3, A4, A5, A6, A7] = ORANGE as [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
];
const [B1] = BLUE as [string];
const FIRST_SIX = ORANGE.slice(0, 6);

function rotation(lineup: readonly MemberId[], bench: readonly MemberId[]): TeamState {
  return { bench, libero: null, lineup, setterZone: 1, system: "5x1" };
}

function matchOf(n: number, orange: TeamRoster): MatchStartedPayload {
  return {
    firstServer: "a",
    formationsVersion: FORMATION_CATALOG_VERSION,
    matchId: `f0000000-0000-4000-8000-${String(n).padStart(ID_DIGITS, "0")}`,
    queue: { players: [], teams: [] },
    rotations: { a: rotation(FIRST_SIX, [A7]), b: null },
    rulesVersion: 1,
    scoring: SHORT_SET,
    teams: { a: orange, b: { memberIds: BLUE } },
  };
}

function answer(player: CorrectionPlayer, authorship: PointAuthorship): CorrectionPlayer {
  const result = attributePoint(player.timeline(), player.last.eventId, authorship);
  if (!result.ok) {
    throw new Error(`refused: ${result.error.code}`);
  }
  return result.value.reduce<CorrectionPlayer>((p, draft) => p.append(draft), player);
}

/**
 * M1: a1..a6 on court (a7 on the bench), orange serves from zone 1 (server a1).
 *  r1 orange wins, attack by a2 | r2 orange wins, unanswered | a7 replaces a6 |
 *  r3 blue wins, opponent-error (a1 serves) | r4 orange wins (blue served), attack by a3. Set 3-1.
 * M2: a7 stays on the bench; orange wins 3-0 with no answers.
 */
function round(): CorrectionPlayer {
  const m1 = CorrectionPlayer.start(matchOf(1, { memberIds: ORANGE }));
  const r1 = answer(m1.point("a"), { kind: "attack", author: A2 });
  const r2 = r1.point("a").run((state) => substitutePlayer(state, "a", A6, A7));
  const r3 = answer(r2.point("b"), { kind: "opponent-error", author: null });
  const r4 = answer(r3.point("a"), { kind: "attack", author: A3 });
  return r4
    .run(confirmSetEnd)
    .run((state) => startMatch(state, matchOf(2, { memberIds: ORANGE })))
    .rallies("aaa")
    .run(confirmSetEnd);
}

function playerOf(summary: RoundSummary, memberId: string) {
  const player = summary.players.find((p) => p.memberId === memberId);
  if (player === undefined) {
    throw new Error("missing player");
  }
  return player;
}

function lineOf(summary: RoundSummary, match: number, memberId: string) {
  const line = summary.finishedMatches[match]?.members.find((m) => m.memberId === memberId);
  if (line === undefined) {
    throw new Error("missing line");
  }
  return line;
}

describe("R105 S4 projection v2, expected values by hand", () => {
  const summary = getRoundSummary(round().timeline(), ON);

  test("a substitute: balance per match is the rallies on court, total is the sum of matches", () => {
    // M1 a1..a5: 3 won, 1 lost = +2; a6 on court r1,r2 = +2; a7 on court r3,r4 = 1-1 = 0; blue -2
    expect(lineOf(summary, 0, A1)).toStrictEqual({ memberId: A1, onCourt: true, plusMinus: 2 });
    expect(lineOf(summary, 0, A6).plusMinus).toBe(2);
    expect(lineOf(summary, 0, A7)).toStrictEqual({ memberId: A7, onCourt: true, plusMinus: 0 });
    expect(lineOf(summary, 0, B1).plusMinus).toBe(-2);
    // M2: a7 on the bench the whole match (not on court, balance 0); a1 on court 3-0 = +3
    expect(lineOf(summary, 1, A7)).toStrictEqual({ memberId: A7, onCourt: false, plusMinus: 0 });
    expect(lineOf(summary, 1, A1).plusMinus).toBe(3);
    expect(playerOf(summary, A1).plusMinus).toBe(5);
    expect(playerOf(summary, A6).plusMinus).toBe(5);
    expect(playerOf(summary, A7).plusMinus).toBe(0);
  });

  test("the total balance equals the sum of the match balances for every player", () => {
    for (const player of summary.players) {
      const sum = summary.finishedMatches
        .flatMap(({ members }) => members)
        .filter(({ memberId }) => memberId === player.memberId)
        .reduce((total, { plusMinus }) => total + plusMinus, 0);
      expect(player.plusMinus).toBe(sum);
    }
  });

  test("serves: only the zone 1 holder; M1 r1..r3 (3, won 2) plus M2 r1..r3 (3, won 3)", () => {
    expect(playerOf(summary, A1).serves).toBe(6);
    expect(playerOf(summary, A1).servePointsWon).toBe(5);
    for (const other of [A2, A3, A4, A5, A6, A7, B1]) {
      expect(playerOf(summary, other).serves).toBe(0);
    }
  });

  test("coverage counts the opponent error and only the points won while on court", () => {
    // a1: M1 won r1,r2,r4 (answered r1,r4) + M2 3 unanswered
    expect(playerOf(summary, A1).teamPointsOnCourt).toBe(6);
    expect(playerOf(summary, A1).attributedTeamPointsOnCourt).toBe(2);
    // a6: M1 r1 (answered), r2; M2 3 unanswered
    expect(playerOf(summary, A6).teamPointsOnCourt).toBe(5);
    expect(playerOf(summary, A6).attributedTeamPointsOnCourt).toBe(1);
    // a7: only r4 (answered); the bench match adds nothing
    expect(playerOf(summary, A7).teamPointsOnCourt).toBe(1);
    expect(playerOf(summary, A7).attributedTeamPointsOnCourt).toBe(1);
    // blue won only r3, an opponent error: answered
    expect(playerOf(summary, B1).teamPointsOnCourt).toBe(1);
    expect(playerOf(summary, B1).attributedTeamPointsOnCourt).toBe(1);
  });

  test("invariants: credited points and attributed points fit the team points on court", () => {
    for (const p of summary.players) {
      const { attack, block, ace, other } = p.pointsByKind;
      expect(attack + block + ace + other).toBeLessThanOrEqual(p.teamPointsOnCourt);
      expect(p.attributedTeamPointsOnCourt).toBeLessThanOrEqual(p.teamPointsOnCourt);
    }
  });

  test("individual points off: coverage and kinds are 0, balance and serves are untouched", () => {
    const off = getRoundSummary(round().timeline(), OFF);
    for (const p of off.players) {
      expect(p.teamPointsOnCourt).toBe(0);
      expect(p.attributedTeamPointsOnCourt).toBe(0);
      expect(p.pointsByKind).toStrictEqual({ attack: 0, block: 0, ace: 0, other: 0 });
    }
    expect(playerOf(off, A1).plusMinus).toBe(5);
    expect(playerOf(off, A1).serves).toBe(6);
    expect(lineOf(off, 0, A7).plusMinus).toBe(0);
  });

  test("an open match adds no line, no serve, no coverage", () => {
    const open = round()
      .run((state) => startMatch(state, matchOf(3, { memberIds: ORANGE })))
      .point("a");
    const withOpen = getRoundSummary(open.timeline(), ON);
    expect(withOpen.finishedMatches).toHaveLength(2);
    expect(playerOf(withOpen, A1).serves).toBe(6);
    expect(playerOf(withOpen, A1).plusMinus).toBe(5);
    expect(playerOf(withOpen, A1).teamPointsOnCourt).toBe(6);
  });
});
