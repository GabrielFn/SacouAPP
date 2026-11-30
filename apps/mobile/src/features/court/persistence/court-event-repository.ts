import type { EventEnvelope } from "@sacou/match-engine";
import { err, ok, type Err } from "@sacou/volley-rules";

import type {
  CourtEventLog,
  CourtLogError,
  CourtLogResult,
  CourtSessionOrigin,
  StoredCourtLog,
} from "../ports/court-event-log";
import type { IdGenerator } from "../../../services/id/id-generator";
import type { SqlDatabase, SqlExecutor, SqlRow } from "../ports/sql-database";
import { continuesLog, hasContiguousSequences } from "./append-rules";
import {
  findSessionsToSync,
  haltSync,
  markTakenOver,
  moveCursor,
  readSyncColumns,
} from "./court-sync-statements";
import { forgetSessionsOf, forgetSessionsOfGroup } from "./forget-statements";
import { FIRST_BATCH } from "./migrations.data";
import {
  loadRefused,
  markRefusedSeen,
  reopenSession,
  replaceWithServerStream,
} from "./server-stream-statements";
import {
  CLOSED_STATUS,
  INSERT_DEVICE_ID,
  INSERT_EVENT,
  INSERT_SESSION,
  OPEN_STATUS,
  SELECT_ACTIVE_SESSION,
  SELECT_DEVICE_ID,
  SELECT_EVENTS,
  SELECT_MAX_POSITION,
  SELECT_MAX_SEQUENCE,
  SELECT_OPEN_SESSION_OF_ROUND,
  SELECT_SESSION,
  SELECT_SESSION_OPENED_AT,
  SELECT_SESSION_ORIGIN,
  UPDATE_SESSION_STATUS,
} from "./court-queries.data";
import {
  fromEventRow,
  isLowercaseUuid,
  readIntegerColumn,
  readTextColumn,
  toEventParams,
} from "./row-mapping";

const VALUE_COLUMN = "value";
/** An empty account key matches no session on purpose: nothing runs (E6.8). */
const NO_OWNER_KEY = "";
const NO_GROUP_ID = "";
const NONE_FORGOTTEN = 0;

/** Carries an `Err` out of a transaction so it rolls back; it never leaves this file. */
class RollbackSignal extends Error {
  constructor(readonly failure: Err<CourtLogError>) {
    super("rollback");
  }
}

/**
 * The transaction of the port commits whenever `work` resolves, so an `Err` returned after a write
 * would keep that write. Here an `Err` rolls everything back and comes out as the same `Err`.
 */
async function atomically<T>(
  database: SqlDatabase,
  work: (transaction: SqlExecutor) => Promise<CourtLogResult<T>>,
): Promise<CourtLogResult<T>> {
  try {
    return await database.transaction(async (transaction) => {
      const result = await work(transaction);
      if (!result.ok) throw new RollbackSignal(result);
      return result;
    });
  } catch (error) {
    if (error instanceof RollbackSignal) return error.failure;
    throw error;
  }
}

/** The database may throw anything, so a failure becomes a code and never forwards its message. */
async function guarded<T>(work: () => Promise<CourtLogResult<T>>): Promise<CourtLogResult<T>> {
  try {
    return await work();
  } catch {
    return err({ code: "storage-failed" });
  }
}

async function readNumber(
  executor: SqlExecutor,
  sql: string,
  params: readonly string[],
): Promise<number> {
  const [row] = await executor.getAll(sql, params);
  const value = readIntegerColumn(row, VALUE_COLUMN);
  if (value === null) {
    throw new Error("expected a number");
  }
  return value;
}

async function readOrCreateDeviceId(
  transaction: SqlExecutor,
  ids: IdGenerator,
): Promise<CourtLogResult<string>> {
  const [row] = await transaction.getAll(SELECT_DEVICE_ID);
  const stored = readTextColumn(row, "device_id");
  if (stored !== null) {
    return isLowercaseUuid(stored) ? ok(stored) : err({ code: "corrupted-log" });
  }
  const created = ids.newId();
  if (!isLowercaseUuid(created)) {
    return err({ code: "storage-failed" });
  }
  await transaction.run(INSERT_DEVICE_ID, [created]);
  return ok(created);
}

async function readSession(
  executor: SqlExecutor,
  courtSessionId: string,
): Promise<SqlRow | undefined> {
  const [row] = await executor.getAll(SELECT_SESSION, [courtSessionId]);
  return row;
}

async function loadSession(
  transaction: SqlExecutor,
  courtSessionId: string,
): Promise<CourtLogResult<StoredCourtLog>> {
  const session = await readSession(transaction, courtSessionId);
  const batch = readIntegerColumn(session, "batch");
  if (batch === null) {
    return err({ code: "session-not-found" });
  }
  const sync = readSyncColumns(session);
  if (!sync.ok) {
    return sync;
  }
  const rows = await transaction.getAll(SELECT_EVENTS, [courtSessionId]);
  const parsed = rows.map(fromEventRow);
  const failure = parsed.find((result): result is Err<CourtLogError> => !result.ok);
  if (failure !== undefined) {
    return failure;
  }
  const events = parsed.flatMap((result) => (result.ok ? [result.value] : []));
  if (!hasContiguousSequences(events)) {
    return err({ code: "corrupted-log" });
  }
  const refused = await loadRefused(transaction, courtSessionId);
  if (!refused.ok) {
    return refused;
  }
  return ok({ batch, events, ...sync.value, ...refused.value });
}

async function appendEnvelopes(
  transaction: SqlExecutor,
  courtSessionId: string,
  envelopes: readonly EventEnvelope[],
): Promise<CourtLogResult<void>> {
  const session = await readSession(transaction, courtSessionId);
  const batch = readIntegerColumn(session, "batch");
  if (batch === null) {
    return err({ code: "session-not-found" });
  }
  // Read in the same transaction as the write: a point marked as the 409 arrives is never kept (D2).
  if (readIntegerColumn(session, "taken_over_batch") !== null) {
    return err({ code: "taken-over" });
  }
  const [first] = envelopes;
  if (first === undefined) {
    return ok(undefined);
  }
  const lastSequence = await readNumber(transaction, SELECT_MAX_SEQUENCE, [
    courtSessionId,
    first.deviceId,
  ]);
  if (!continuesLog(envelopes, { courtSessionId, batch, lastSequence })) {
    return err({ code: "sequence-conflict" });
  }
  const lastPosition = await readNumber(transaction, SELECT_MAX_POSITION, [courtSessionId]);
  for (const [index, envelope] of envelopes.entries()) {
    await transaction.run(INSERT_EVENT, toEventParams(lastPosition + index + 1, envelope));
  }
  return ok(undefined);
}

async function setStatus(
  transaction: SqlExecutor,
  courtSessionId: string,
  status: string,
): Promise<CourtLogResult<void>> {
  if ((await readSession(transaction, courtSessionId)) === undefined) {
    return err({ code: "session-not-found" });
  }
  await transaction.run(UPDATE_SESSION_STATUS, [status, courtSessionId]);
  return ok(undefined);
}

/** Both IDs or none: a sample session has neither. */
function originOf(row: SqlRow | undefined): CourtSessionOrigin | null {
  const groupId = readTextColumn(row, "group_id");
  const roundId = readTextColumn(row, "round_id");
  return groupId === null || roundId === null ? null : { groupId, roundId };
}

/** The court log on SQLite. Every method is atomic: it commits whole or leaves the file as it was. */
export function createCourtEventRepository(database: SqlDatabase, ids: IdGenerator): CourtEventLog {
  return {
    getDeviceId: () => guarded(() => atomically(database, (tx) => readOrCreateDeviceId(tx, ids))),
    openSession: (courtSessionId, origin) =>
      guarded(async () => {
        await database.run(INSERT_SESSION, [
          courtSessionId,
          OPEN_STATUS,
          FIRST_BATCH,
          origin?.groupId ?? null,
          origin?.roundId ?? null,
          origin?.ownerKey ?? null,
          origin?.openedAt ?? null,
        ]);
        return ok(undefined);
      }),
    findOrigin: (courtSessionId) =>
      guarded(async () => {
        const [row] = await database.getAll(SELECT_SESSION_ORIGIN, [courtSessionId]);
        return ok(originOf(row));
      }),
    findOpenedAt: (courtSessionId) =>
      guarded(async () => {
        const [row] = await database.getAll(SELECT_SESSION_OPENED_AT, [courtSessionId]);
        return ok(readIntegerColumn(row, "opened_at"));
      }),
    findActiveSession: () =>
      guarded(async () => {
        const [row] = await database.getAll(SELECT_ACTIVE_SESSION, [OPEN_STATUS]);
        return ok(readTextColumn(row, "court_session_id"));
      }),
    findOpenSessionOfRound: (roundId) =>
      guarded(async () => {
        const [row] = await database.getAll(SELECT_OPEN_SESSION_OF_ROUND, [OPEN_STATUS, roundId]);
        return ok(readTextColumn(row, "court_session_id"));
      }),
    closeSession: (courtSessionId) =>
      guarded(() => atomically(database, (tx) => setStatus(tx, courtSessionId, CLOSED_STATUS))),
    reopenSession: (courtSessionId) =>
      guarded(() =>
        atomically(database, async (tx) => {
          const device = await readOrCreateDeviceId(tx, ids);
          return device.ok ? reopenSession(tx, courtSessionId, device.value) : device;
        }),
      ),
    load: (courtSessionId) =>
      guarded(() => atomically(database, (tx) => loadSession(tx, courtSessionId))),
    append: (courtSessionId, envelopes) =>
      guarded(() => atomically(database, (tx) => appendEnvelopes(tx, courtSessionId, envelopes))),
    findSessionsToSync: (deviceId) => guarded(() => findSessionsToSync(database, deviceId)),
    markAcknowledged: (courtSessionId, sequence) =>
      guarded(() =>
        atomically(database, (tx) => moveCursor(tx, courtSessionId, sequence, { onlyUp: true })),
      ),
    rewindAcknowledged: (courtSessionId, sequence) =>
      guarded(() =>
        atomically(database, (tx) => moveCursor(tx, courtSessionId, sequence, { onlyUp: false })),
      ),
    haltSync: (courtSessionId, code) =>
      guarded(() => atomically(database, (tx) => haltSync(tx, courtSessionId, code))),
    markTakenOver: (courtSessionId, deviceId, notice) =>
      guarded(() =>
        atomically(database, (tx) => markTakenOver(tx, courtSessionId, deviceId, notice)),
      ),
    replaceWithServerStream: (stream) =>
      guarded(() => atomically(database, (tx) => replaceWithServerStream(tx, stream))),
    markRefusedSeen: (courtSessionId) =>
      guarded(() => atomically(database, (tx) => markRefusedSeen(tx, courtSessionId))),
    forgetSessionsOf: (ownerKey) =>
      ownerKey === NO_OWNER_KEY
        ? Promise.resolve(ok(NONE_FORGOTTEN))
        : guarded(() => atomically(database, (tx) => forgetSessionsOf(tx, ownerKey))),
    forgetSessionsOfGroup: (groupId) =>
      groupId === NO_GROUP_ID
        ? Promise.resolve(ok(NONE_FORGOTTEN))
        : guarded(() => atomically(database, (tx) => forgetSessionsOfGroup(tx, groupId))),
  };
}
