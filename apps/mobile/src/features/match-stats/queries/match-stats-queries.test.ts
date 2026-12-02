import { QueryClient } from "@tanstack/react-query";
import { describe, expect, test, vi } from "vitest";

import { apiErr, apiOk } from "../../../services/api/api-result";
import type { MatchStats, SacouApi } from "../../../services/api/sacou-api";
import { queryKeys } from "../../../services/query/query-keys";
import { matchStatsQuery } from "./match-stats-queries";

const TARGET = { groupId: "g1", roundId: "r1", matchId: "m1" };
const STATS = { matchId: "m1", roundId: "r1" } as unknown as MatchStats;

function apiWith(getMatchStats: SacouApi["getMatchStats"]): SacouApi {
  return { getMatchStats } as unknown as SacouApi;
}

describe("the query of screen 'Partida' (criteria 11, 17 and 19), with a fake API", () => {
  test("a deep link works with no other cache: it asks only for the match, under the round's key", async () => {
    const getMatchStats = vi.fn(() => Promise.resolve(apiOk(STATS)));
    const client = new QueryClient();

    await expect(client.query(matchStatsQuery(apiWith(getMatchStats), TARGET))).resolves.toBe(
      STATS,
    );

    expect(getMatchStats).toHaveBeenCalledExactlyOnceWith("g1", "r1", "m1");
    expect(client.getQueryData(queryKeys.matchStats("g1", "r1", "m1"))).toBe(STATS);
    expect(client.getQueryData(["me", "matches"])).toBeUndefined();
  });

  test("the 404 of an open or unknown match is an error, never data", async () => {
    const notFound = apiErr<MatchStats>({
      kind: "problem",
      status: 404,
      code: "stats.match-not-found",
    });
    const client = new QueryClient();

    await expect(
      client.query(
        matchStatsQuery(
          apiWith(() => Promise.resolve(notFound)),
          TARGET,
        ),
      ),
    ).rejects.toBeDefined();
    expect(client.getQueryData(queryKeys.matchStats("g1", "r1", "m1"))).toBeUndefined();
  });

  test("a match is kept per match: two matches of one round never share an entry", () => {
    expect(queryKeys.matchStats("g1", "r1", "m1")).not.toEqual(
      queryKeys.matchStats("g1", "r1", "m2"),
    );
    expect(queryKeys.matchStats("g1", "r1", "m1")).not.toEqual(
      queryKeys.matchStats("g2", "r1", "m1"),
    );
  });
});
