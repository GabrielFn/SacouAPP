import { MutationObserver } from "@tanstack/react-query";
import { describe, expect, test } from "vitest";

import { createFakeSacouApi } from "../../../adapters/fake-sacou-api";
import type { ApiError } from "../../../services/api/api-error";
import { errorTextOf } from "../../../services/api/api-error-text";
import { apiErr, apiOk } from "../../../services/api/api-result";
import { createSacouQueryClient } from "../../../services/query/query-client";
import { queryKeys } from "../../../services/query/query-keys";
import { renameGroupMutation } from "../queries/rename-group-mutation";
import { adjustmentRows, canSaveName } from "./group-adjustments";
import {
  groupAdjustmentsReducer,
  initialGroupAdjustmentsState,
  type GroupAdjustmentsAction,
  type GroupAdjustmentsState,
} from "./group-adjustments.reducer";

const NAME = "Racha de terça";
const NAME_LIMIT = 60;

describe("the lines of Ajustes do grupo (criterion 21)", () => {
  test.each([
    ["admin", ["rules", "name", "leave"]],
    ["coAdmin", ["rules", "name", "leave"]],
    ["scorekeeper", ["rules", "leave"]],
    ["player", ["rules", "leave"]],
  ] as const)("%s sees %j, Como jogamos first", (role, rows) => {
    expect(adjustmentRows(role)).toEqual(rows);
  });

  test("no line while the role is unknown", () => {
    expect(adjustmentRows(undefined)).toEqual([]);
  });
});

describe("Salvar of the name (criterion 22)", () => {
  test.each([
    ["the same name", NAME, false],
    ["the same name with spaces around", `  ${NAME} `, false],
    ["only spaces", "   ", false],
    ["empty", "", false],
    ["a new name", "Racha de quinta", true],
    ["60 letters", "a".repeat(NAME_LIMIT), true],
    ["61 letters, judged by the server", "a".repeat(NAME_LIMIT + 1), true],
  ])("%s → %s", (_case, draft, enabled) => {
    expect(canSaveName(draft, NAME)).toBe(enabled);
  });
});

const CLOSED: GroupAdjustmentsState = initialGroupAdjustmentsState;
const OPEN: GroupAdjustmentsState = { kind: "rename", draft: NAME, saving: false, errorText: null };
const TYPED: GroupAdjustmentsState = { ...OPEN, draft: "Novo" };
const SAVING: GroupAdjustmentsState = { ...TYPED, saving: true };
const FAILED: GroupAdjustmentsState = { ...TYPED, errorText: "Sem conexão." };
const LEAVE: GroupAdjustmentsState = { kind: "leave" };

const ACTIONS: readonly GroupAdjustmentsAction[] = [
  { type: "rename-opened", name: NAME },
  { type: "name-typed", text: "Novo" },
  { type: "save-started" },
  { type: "save-failed", errorText: "Sem conexão." },
  { type: "saved" },
  { type: "leave-asked" },
  { type: "closed" },
];

/** Every state × every action: the expected next state (criterion 24, exhaustive). */
const TABLE: readonly (readonly [
  string,
  GroupAdjustmentsState,
  readonly GroupAdjustmentsState[],
])[] = [
  ["closed", CLOSED, [OPEN, CLOSED, CLOSED, CLOSED, CLOSED, LEAVE, CLOSED]],
  ["typed", TYPED, [OPEN, TYPED, SAVING, FAILED, CLOSED, LEAVE, CLOSED]],
  ["saving", SAVING, [OPEN, SAVING, SAVING, FAILED, CLOSED, LEAVE, SAVING]],
  ["failed", FAILED, [OPEN, TYPED, SAVING, FAILED, CLOSED, LEAVE, CLOSED]],
  ["leave", LEAVE, [OPEN, LEAVE, LEAVE, LEAVE, LEAVE, LEAVE, CLOSED]],
];

describe("the reducer of the name sheet and of the leave confirmation", () => {
  test.each(TABLE)("from %s", (_name, state, expected) => {
    expect(ACTIONS.map((action) => groupAdjustmentsReducer(state, action))).toEqual(expected);
  });

  test("a keystroke clears the refused text and keeps what was typed", () => {
    expect(groupAdjustmentsReducer(FAILED, { type: "name-typed", text: "Novo!" })).toEqual({
      ...TYPED,
      draft: "Novo!",
    });
  });
});

describe("renameGroupMutation", () => {
  function setup() {
    const fake = createFakeSacouApi();
    const client = createSacouQueryClient();
    client.setQueryData(queryKeys.group("g1"), { name: NAME });
    client.setQueryData(queryKeys.groups(), [{ groupId: "g1", name: NAME }]);
    return {
      fake,
      client,
      observer: new MutationObserver(client, renameGroupMutation({ api: fake.api, client }, "g1")),
    };
  }

  test("sends the trimmed name and makes the group and the list stale", async () => {
    const { fake, client, observer } = setup();
    fake.respond("renameGroup", apiOk({ groupId: "g1", name: "Racha de quinta" }));
    await observer.mutate("  Racha de quinta ");
    expect(fake.calls()[0]?.args).toEqual(["g1", "Racha de quinta"]);
    expect(client.getQueryState(queryKeys.group("g1"))?.isInvalidated).toBe(true);
    expect(client.getQueryState(queryKeys.groups())?.isInvalidated).toBe(true);
  });

  test("61 letters: the refusal reads as the text of groups.name-invalid", async () => {
    const { fake, client, observer } = setup();
    const refused = { kind: "problem", status: 400, code: "groups.name-invalid" } as ApiError;
    fake.respond("renameGroup", apiErr(refused));
    const error = await observer
      .mutate("a".repeat(NAME_LIMIT + 1))
      .catch((caught: unknown) => caught);
    expect(errorTextOf(error)).toBe("Escolha um nome de até 60 letras, sem deixar em branco.");
    expect(client.getQueryState(queryKeys.group("g1"))?.isInvalidated).toBe(false);
  });
});
