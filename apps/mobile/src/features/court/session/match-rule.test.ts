import { describe, expect, test } from "vitest";

import { createFakeCourtMatchRules } from "../../../adapters/fake-court-match-rules";
import { createFakeCourtRoundSettings } from "../../../adapters/fake-court-round-settings";
import { createSequentialIdGenerator } from "../../../adapters/fake-sequential-id-generator";
import { createCourtEventRepository } from "../persistence/court-event-repository";
import { createCourtMatchRulesRepository } from "../persistence/court-match-rules-repository";
import { forgetSessionsOfGroup } from "../persistence/forget-statements";
import { openMigratedDatabase } from "../persistence/log-envelopes.test.fixture";
import type { CourtMatchRules } from "../ports/court-match-rules";
import type { CourtRoundSettings } from "../ports/court-round-settings";
import type { CourtSessionOrigin } from "../ports/court-event-log";
import { isAuthorRequired, readAuthorRequired, rememberMatchRule } from "./match-rule";

const SESSION = "s1";
const ORIGIN = { groupId: "g1", roundId: "r1" };

/** What the court does: read the rule, then store what it read. */
async function resolveAuthorRequired(
  rules: CourtMatchRules,
  settings: CourtRoundSettings,
  origin: CourtSessionOrigin | null,
  courtSessionId: string,
  matchId: string,
): Promise<boolean> {
  const reading = await readAuthorRequired(rules, settings, origin, courtSessionId, matchId);
  await rememberMatchRule(rules, reading, courtSessionId, matchId);
  return isAuthorRequired(reading);
}

describe("the rule a match starts with (R105, criterion 41)", () => {
  test("the setting of the round is read when the match is first seen and then kept", async () => {
    const rules = createFakeCourtMatchRules();
    const on = createFakeCourtRoundSettings(["r1"], ["r1"]);
    const off = createFakeCourtRoundSettings(["r1"], []);

    expect(await resolveAuthorRequired(rules, on, ORIGIN, SESSION, "m1")).toBe(true);
    // The admin turned it off in the middle of the match: m1 keeps the rule it started with.
    expect(await resolveAuthorRequired(rules, off, ORIGIN, SESSION, "m1")).toBe(true);
    // The next match reads the setting again.
    expect(await resolveAuthorRequired(rules, off, ORIGIN, SESSION, "m2")).toBe(false);
  });

  test("turned on in the middle of a match, it applies from the next one", async () => {
    const rules = createFakeCourtMatchRules();
    const off = createFakeCourtRoundSettings(["r1"], []);
    const on = createFakeCourtRoundSettings(["r1"], ["r1"]);

    expect(await resolveAuthorRequired(rules, off, ORIGIN, SESSION, "m1")).toBe(false);
    expect(await resolveAuthorRequired(rules, on, ORIGIN, SESSION, "m1")).toBe(false);
    expect(await resolveAuthorRequired(rules, on, ORIGIN, SESSION, "m2")).toBe(true);
  });

  test('without "Ponto individual" the rule is off, and a sample session has none', async () => {
    const rules = createFakeCourtMatchRules();
    const parentOff = createFakeCourtRoundSettings([], ["r1"]);
    expect(await resolveAuthorRequired(rules, parentOff, ORIGIN, SESSION, "m1")).toBe(false);
    const on = createFakeCourtRoundSettings(["r1"], ["r1"]);
    expect(await resolveAuthorRequired(rules, on, null, SESSION, "m2")).toBe(false);
  });
});

describe("a round not on the phone yet (R105, review of S6)", () => {
  const coldThenWarm = (): { settings: CourtRoundSettings; warm: () => void } => {
    let known = false;
    return {
      settings: {
        individualPoints: () => known,
        individualPointsRequired: () => (known ? true : null),
      },
      warm: () => {
        known = true;
      },
    };
  };

  test("is no answer: nothing is stored, and a later read takes the setting", async () => {
    const rules = createFakeCourtMatchRules();
    const round = coldThenWarm();

    const cold = await readAuthorRequired(rules, round.settings, ORIGIN, SESSION, "m1");
    expect(cold).toEqual({ kind: "unknown" });
    await rememberMatchRule(rules, cold, SESSION, "m1");
    expect(await rules.findAuthorRequired(SESSION, "m1")).toBeNull();
    expect(isAuthorRequired(cold)).toBe(false);

    round.warm();
    expect(await resolveAuthorRequired(rules, round.settings, ORIGIN, SESSION, "m1")).toBe(true);
    expect(await rules.findAuthorRequired(SESSION, "m1")).toBe(true);
  });

  test("reading never stores: only rememberMatchRule does", async () => {
    const rules = createFakeCourtMatchRules();
    const on = createFakeCourtRoundSettings(["r1"], ["r1"]);
    expect(await readAuthorRequired(rules, on, ORIGIN, SESSION, "m1")).toEqual({
      kind: "read",
      required: true,
    });
    expect(await rules.findAuthorRequired(SESSION, "m1")).toBeNull();
  });
});

describe("the rule of a match on SQLite", () => {
  async function openRepositories() {
    const { database } = await openMigratedDatabase();
    const log = createCourtEventRepository(database, createSequentialIdGenerator());
    await log.openSession(SESSION, ORIGIN);
    return { database, rules: createCourtMatchRulesRepository(database) };
  }

  test("it survives reading again, and the first answer stands", async () => {
    const { rules } = await openRepositories();
    expect(await rules.findAuthorRequired(SESSION, "m1")).toBeNull();
    await rules.rememberAuthorRequired(SESSION, "m1", true);
    await rules.rememberAuthorRequired(SESSION, "m1", false);
    expect(await rules.findAuthorRequired(SESSION, "m1")).toBe(true);
    expect(await rules.findAuthorRequired(SESSION, "m2")).toBeNull();
  });

  test("forgetting the sessions of a group takes the rules with them", async () => {
    const { database, rules } = await openRepositories();
    await rules.rememberAuthorRequired(SESSION, "m1", true);
    const forgotten = await database.transaction((transaction) =>
      forgetSessionsOfGroup(transaction, ORIGIN.groupId),
    );
    expect(forgotten.ok).toBe(true);
    expect(await rules.findAuthorRequired(SESSION, "m1")).toBeNull();
  });
});
