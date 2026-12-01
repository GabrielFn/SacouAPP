import type { CourtMatchRules } from "../ports/court-match-rules";
import type { SqlDatabase } from "../ports/sql-database";
import { INSERT_MATCH_RULE, SELECT_MATCH_RULE } from "./court-queries.data";
import { readIntegerColumn } from "./row-mapping";

const REQUIRED = 1;
const NOT_REQUIRED = 0;

/**
 * The rule of each match on SQLite. A failed read or write is a rule that is off: it never blocks
 * the court, which keeps working with the author as an option (the rule only adds a step).
 */
export function createCourtMatchRulesRepository(database: SqlDatabase): CourtMatchRules {
  return {
    async findAuthorRequired(courtSessionId, matchId) {
      try {
        const [row] = await database.getAll(SELECT_MATCH_RULE, [courtSessionId, matchId]);
        const stored = readIntegerColumn(row, "author_required");
        return stored === null ? null : stored === REQUIRED;
      } catch {
        return null;
      }
    },
    async rememberAuthorRequired(courtSessionId, matchId, required) {
      try {
        await database.run(INSERT_MATCH_RULE, [
          courtSessionId,
          matchId,
          required ? REQUIRED : NOT_REQUIRED,
        ]);
      } catch {
        // Nothing to do: the next read asks the settings again.
      }
    },
  };
}
