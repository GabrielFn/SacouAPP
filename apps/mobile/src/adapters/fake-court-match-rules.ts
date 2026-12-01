import type { CourtMatchRules } from "../features/court/ports/court-match-rules";

/** The rules of the matches in memory, for tests and the development screens. */
export function createFakeCourtMatchRules(): CourtMatchRules {
  const stored = { value: new Map<string, boolean>() as ReadonlyMap<string, boolean> };
  const keyOf = (courtSessionId: string, matchId: string) => `${courtSessionId}/${matchId}`;
  return {
    findAuthorRequired: (courtSessionId, matchId) =>
      Promise.resolve(stored.value.get(keyOf(courtSessionId, matchId)) ?? null),
    rememberAuthorRequired: (courtSessionId, matchId, required) => {
      const key = keyOf(courtSessionId, matchId);
      if (!stored.value.has(key)) {
        stored.value = new Map([...stored.value, [key, required]]);
      }
      return Promise.resolve();
    },
  };
}
