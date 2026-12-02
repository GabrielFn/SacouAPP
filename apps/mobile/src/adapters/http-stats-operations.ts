import type { SacouApi } from "../services/api/sacou-api";
import { round, type Client, type Execute } from "./http-path-params";

/** The operations of the Stats module: the person's own numbers (E4.13) and matches (R105), a round's summary (E4.12), a match (R105 S2) and the MVP vote (E4.18). */
export function createStatsOperations(
  client: Client,
  execute: Execute,
): Pick<
  SacouApi,
  | "getMyStats"
  | "getMyMatches"
  | "getRoundSummary"
  | "getMatchStats"
  | "getMvpVoting"
  | "castMvpVote"
> {
  return {
    // No `year`: the server uses the current season in America/Sao_Paulo and answers it (`year`).
    getMyStats: () => execute((init) => client.GET("/v1/me/stats", init)),
    // No `year` either: the same season as the numbers above it (R105).
    getMyMatches: () => execute((init) => client.GET("/v1/me/matches", init)),
    getRoundSummary: (groupId, roundId) =>
      execute((init) =>
        client.GET("/v1/groups/{groupId}/rounds/{roundId}/summary", {
          ...init,
          ...round(groupId, roundId),
        }),
      ),
    getMatchStats: (groupId, roundId, matchId) =>
      execute((init) =>
        client.GET("/v1/groups/{groupId}/rounds/{roundId}/matches/{matchId}/stats", {
          ...init,
          params: { path: { groupId, roundId, matchId } },
        }),
      ),
    getMvpVoting: (groupId, roundId) =>
      execute((init) =>
        client.GET("/v1/groups/{groupId}/rounds/{roundId}/mvp-voting", {
          ...init,
          ...round(groupId, roundId),
        }),
      ),
    // The `result` route is not read: the outcome comes in the summary and the voters never show (question 174).
    castMvpVote: (groupId, roundId, candidateMemberId) =>
      execute((init) =>
        client.POST("/v1/groups/{groupId}/rounds/{roundId}/mvp-voting/vote", {
          ...init,
          ...round(groupId, roundId),
          body: { candidateMemberId },
        }),
      ),
  };
}
