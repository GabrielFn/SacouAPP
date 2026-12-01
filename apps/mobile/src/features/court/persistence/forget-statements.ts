import { ok } from "@sacou/volley-rules";

import type { CourtLogResult } from "../ports/court-event-log";
import type { SqlExecutor } from "../ports/sql-database";
import {
  COUNT_SESSIONS_OF_GROUP,
  COUNT_SESSIONS_OF_OWNER,
  DELETE_EVENTS_OF_GROUP,
  DELETE_RULES_OF_GROUP,
  DELETE_EVENTS_OF_OWNER,
  DELETE_RULES_OF_OWNER,
  DELETE_REFUSED_OF_GROUP,
  DELETE_REFUSED_OF_OWNER,
  DELETE_SESSIONS_OF_GROUP,
  DELETE_SESSIONS_OF_OWNER,
} from "./court-queries.data";
import { readIntegerColumn } from "./row-mapping";

const NOTHING_FORGOTTEN = 0;
const COUNT_COLUMN = "value";

/** The four statements that forget a set of sessions, each with one parameter: the key that picks them. */
interface ForgetStatements {
  readonly count: string;
  readonly refused: string;
  readonly rules: string;
  readonly events: string;
  readonly sessions: string;
}

const OF_OWNER: ForgetStatements = {
  count: COUNT_SESSIONS_OF_OWNER,
  refused: DELETE_REFUSED_OF_OWNER,
  rules: DELETE_RULES_OF_OWNER,
  events: DELETE_EVENTS_OF_OWNER,
  sessions: DELETE_SESSIONS_OF_OWNER,
};

const OF_GROUP: ForgetStatements = {
  count: COUNT_SESSIONS_OF_GROUP,
  refused: DELETE_REFUSED_OF_GROUP,
  rules: DELETE_RULES_OF_GROUP,
  events: DELETE_EVENTS_OF_GROUP,
  sessions: DELETE_SESSIONS_OF_GROUP,
};

/** Inside the transaction of the caller. The children go first: their rows point at the session (`REFERENCES`). */
async function forget(
  transaction: SqlExecutor,
  statements: ForgetStatements,
  key: string,
): Promise<CourtLogResult<number>> {
  const [row] = await transaction.getAll(statements.count, [key]);
  const count = readIntegerColumn(row, COUNT_COLUMN) ?? NOTHING_FORGOTTEN;
  if (count === NOTHING_FORGOTTEN) return ok(NOTHING_FORGOTTEN);
  await transaction.run(statements.refused, [key]);
  await transaction.run(statements.rules, [key]);
  await transaction.run(statements.events, [key]);
  await transaction.run(statements.sessions, [key]);
  return ok(count);
}

/** The sessions of a deleted account leave the device (E6.8). */
export function forgetSessionsOf(
  transaction: SqlExecutor,
  ownerKey: string,
): Promise<CourtLogResult<number>> {
  return forget(transaction, OF_OWNER, ownerKey);
}

/** The sessions of a group deleted on this phone leave the device (E6.10, criterion 33). */
export function forgetSessionsOfGroup(
  transaction: SqlExecutor,
  groupId: string,
): Promise<CourtLogResult<number>> {
  return forget(transaction, OF_GROUP, groupId);
}
