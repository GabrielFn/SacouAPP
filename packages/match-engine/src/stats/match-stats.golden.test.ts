import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { parseEventEnvelope } from "../event-log/parse-envelope.js";
import { replayTimeline } from "../event-log/replay-events.js";
import type { EventEnvelope } from "../event-log/types.js";
import { SCORE_APPLIERS } from "../score/appliers.js";
import type { CourtSessionState } from "../score/types.js";
import { getMatchStats } from "./match-stats.js";
import type { MatchStats, MatchStatsOptions } from "./types.js";

interface MatchStatsCase {
  readonly id: string;
  readonly courtSessionId: string;
  readonly initialState: CourtSessionState;
  readonly matchId: string;
  readonly options: MatchStatsOptions;
  readonly events: readonly unknown[];
  readonly expected: { readonly ok: true; readonly matchStats: MatchStats | null };
}

function readMatchStatsCases(): readonly MatchStatsCase[] {
  const url = new URL("../../golden/match-stats.json", import.meta.url);
  return JSON.parse(readFileSync(url, "utf8")) as readonly MatchStatsCase[];
}

const CASES = readMatchStatsCases();

/** Literal, never read from the file: a case that disappears must fail. */
const EXPECTED_IDS: readonly string[] = [
  "m1-serve-and-reception-by-the-team-that-served",
  "m2-an-undone-point-shortens-the-run",
  "m3-serving-team-changed-moves-only-later-rallies",
  "m4-free-system-side-out-every-rally-six-rotations",
  "m5-beach-2x2-no-rotation-no-server",
  "m6-5x1-libero-never-serves",
  "m7-6x2-libero-never-serves",
  "m8-beach-4x4-team-of-three",
  "m9-points-by-kind-add-up-to-the-points",
  "m10-answer-of-an-undone-point-counts-nothing",
  "m11-answer-changed-twice-the-last-counts",
  "m12-individual-points-off-no-kinds",
  "m13-manual-end-without-a-rally",
  "m14-points-after-the-last-set-of-a-manual-end",
  "m15-undone-lineup-change-keeps-the-bench-out",
  "m16-open-match-is-null",
  "m17-unknown-match-is-null",
  "m18-run-not-carried-across-sets",
  "m19-active-substitution-plus-minus-only-on-court",
];

function parseEnvelopes(events: readonly unknown[]): readonly EventEnvelope[] {
  return events.map((raw) => {
    const envelope = parseEventEnvelope(raw);
    if (!envelope.ok) {
      throw new Error(`invalid envelope: ${envelope.error.field}`);
    }
    return envelope.value;
  });
}

function replayCase({ courtSessionId, initialState, matchId, options, events }: MatchStatsCase) {
  const timeline = replayTimeline(
    { courtSessionId, initialState, appliers: SCORE_APPLIERS },
    parseEnvelopes(events),
  );
  if (!timeline.ok) {
    return { ok: false, ...timeline.error };
  }
  return { ok: true, matchStats: getMatchStats(timeline.value, matchId, options) };
}

describe("match stats golden", () => {
  test.each(CASES)("$id", (goldenCase) => {
    const outcome = replayCase(goldenCase);

    expect(outcome).toStrictEqual(goldenCase.expected);
    // Key order is part of the contract with the C# port.
    expect(JSON.stringify(outcome)).toBe(JSON.stringify(goldenCase.expected));
  });

  test("has exactly the expected cases", () => {
    expect(CASES.map(({ id }) => id)).toStrictEqual(EXPECTED_IDS);
  });
});

/** The numbers of the plan (R105, criteria 12 to 15), written by hand: the file is not its own proof. */
describe("match stats golden, checked by hand", () => {
  const SEVENTH_OF_A = "a0000000-0000-4000-8000-000000000007";

  function statsOf(id: string): MatchStats | null {
    const goldenCase = CASES.find((candidate) => candidate.id.startsWith(`${id}-`));
    return goldenCase === undefined ? null : goldenCase.expected.matchStats;
  }

  function requiredStatsOf(id: string): MatchStats {
    const stats = statsOf(id);
    if (stats === null) {
      throw new Error(`no stats in ${id}`);
    }
    return stats;
  }

  test("m1: the team that served right before the point", () => {
    const { teams } = requiredStatsOf("m1");
    expect(teams.a.serve).toStrictEqual({ rallies: 30, won: 18 });
    expect(teams.b.reception).toStrictEqual({ rallies: 30, won: 12 });
    expect([teams.a.points, teams.b.points]).toStrictEqual([30, 12]);
  });

  test("m2 and m3: an undone point and a corrected serve", () => {
    expect(requiredStatsOf("m2").teams.a.longestRun).toBe(5);
    const { teams } = requiredStatsOf("m3");
    expect([teams.a.serve, teams.b.serve]).toStrictEqual([
      { rallies: 3, won: 3 },
      { rallies: 2, won: 1 },
    ]);
  });

  test("m4 and m5: six rotations in the free system, none on the sand", () => {
    const free = requiredStatsOf("m4");
    expect(free.teams.a.rotations?.map(({ rallies }) => rallies)).toStrictEqual([2, 2, 2, 2, 2, 2]);
    expect(free.teams.b.rotations).toHaveLength(6);
    const beach = requiredStatsOf("m5");
    expect([beach.teams.a.rotations, beach.teams.b.rotations]).toStrictEqual([null, null]);
    expect(beach.members.every(({ serves }) => serves === null)).toBe(true);
  });

  test.each(["m6", "m7"])("%s: the libero stands on the court and never serves", (id) => {
    const libero = requiredStatsOf(id).members.find(({ memberId }) => memberId === SEVENTH_OF_A);
    expect(libero).toMatchObject({ onCourt: true, serves: 0, servePointsWon: 0 });
  });

  test("m9: the six kinds add up to the points", () => {
    expect(requiredStatsOf("m9").teams.a.pointsByKind).toStrictEqual({
      attack: 10,
      block: 2,
      ace: 3,
      other: 0,
      opponentError: 6,
      unattributed: 4,
    });
  });

  test("m10 to m12: only the last valid answer of an active point, none with the option off", () => {
    expect(requiredStatsOf("m10").teams.a.pointsByKind).toMatchObject({
      attack: 1,
      block: 0,
      ace: 0,
      unattributed: 1,
    });
    expect(requiredStatsOf("m11").teams.a.pointsByKind).toMatchObject({ attack: 0, ace: 1 });
    const off = requiredStatsOf("m12");
    expect(off.teams.a.pointsByKind).toBeNull();
    expect(off.members.every(({ pointsByKind }) => pointsByKind === null)).toBe(true);
  });

  test("m13 to m15: manual ends and an undone lineup change", () => {
    const empty = requiredStatsOf("m13");
    expect(empty.sets).toStrictEqual([]);
    expect(empty.members.some(({ onCourt }) => onCourt)).toBe(false);
    const sets = requiredStatsOf("m14").sets.map(({ pointsA, pointsB }) => [pointsA, pointsB]);
    expect(sets).toStrictEqual([
      [3, 0],
      [1, 1],
    ]);
    const bench = requiredStatsOf("m15").members.find(({ memberId }) => memberId === SEVENTH_OF_A);
    expect(bench).toMatchObject({ onCourt: false, plusMinus: 0 });
  });

  test("m16 and m17: an open or unknown match has no statistics", () => {
    expect([statsOf("m16"), statsOf("m17")]).toStrictEqual([null, null]);
  });

  // Tester extras (R105 S2a): expected values worked out on paper, not taken from the code.
  const memberA = (id: string, n: number) =>
    requiredStatsOf(id).members.find(
      ({ memberId }) => memberId === `a0000000-0000-4000-8000-00000000000${String(n)}`,
    );

  test("m18: a run is not carried over the set break (set 2 opens with the side that closed set 1)", () => {
    // Rallies aaa | ab: A closes set 1 with 3 and opens set 2 with a point: 3, never 4.
    const stats = requiredStatsOf("m18");
    expect(stats.teams.a.longestRun).toBe(3);
    expect(stats.teams.b.longestRun).toBe(1);
    expect(stats.sets.map(({ rallies }) => rallies.join(""))).toStrictEqual(["aaa", "ab"]);
  });

  test("m19: a substitution that stands counts +/- only while on the court", () => {
    // Rallies a a | a6 out, a7 in | b b: who left saw +2, who came in saw -2, the others 0.
    expect(memberA("m19", 6)).toMatchObject({ onCourt: true, plusMinus: 2 });
    expect(memberA("m19", 7)).toMatchObject({ onCourt: true, plusMinus: -2 });
    expect(memberA("m19", 3)?.plusMinus).toBe(0);
    expect(memberA("m19", 1)).toMatchObject({ serves: 3, servePointsWon: 2 });
  });

  test("m6: serves of the starters and the libero balance, by hand", () => {
    // A wins 9 of 16 rallies (+2 for anyone always on court). Server 1 serves rallies 1 and 13
    // (lost both), server 2 rallies 3, 15 and 16 (won 15 and 16).
    expect(memberA("m6", 1)).toMatchObject({ serves: 2, servePointsWon: 0 });
    expect(memberA("m6", 2)).toMatchObject({ serves: 3, servePointsWon: 2 });
    // The middles saw +1 and -1 on court, so +1 and +3 while the libero covered them: 1 + 3 = 4.
    expect(memberA("m6", 7)?.plusMinus).toBe(4);
  });
});
