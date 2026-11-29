import { describe, expect, test } from "vitest";

import type { ApiError } from "../../../services/api/api-error";
import { ApiFailure } from "../../../services/api/api-error";
import { apiErrorKindTexts } from "../../../strings/api-errors.pt-BR";
import { strings } from "../../../strings/pt-BR";
import {
  canDeleteGroup,
  deleteGroupErrorText,
  deleteNameMatches,
  isGroupGone,
} from "./delete-group";
import {
  closedDeleteGroupDialog,
  deleteGroupDialogReducer,
  type DeleteGroupDialogState,
} from "./delete-group.reducer";

const NAME = "Racha de Terça";

function problem(status: number, code: string): ApiFailure {
  return new ApiFailure({ kind: "problem", status, code } as ApiError);
}

describe("the typed name confirms the deletion (question 260, option 1)", () => {
  test.each([
    ["racha de terça ", true],
    ["Racha de Terça", true],
    ["  RACHA DE TERÇA", true],
    ["Racha de Terca", false],
    ["Racha", false],
    ["", false],
    ["Racha  de Terça", false],
  ])("%j confirms %j", (typed, expected) => {
    expect(deleteNameMatches(typed, NAME)).toBe(expected);
  });

  test("emojis must be there, and an accent typed in two parts is the same letter", () => {
    expect(deleteNameMatches("vôlei 🏐", "Vôlei 🏐")).toBe(true);
    expect(deleteNameMatches("vôlei", "Vôlei 🏐")).toBe(false);
    expect(deleteNameMatches("Racha de Terça", NAME)).toBe(true);
  });

  test("a name of only spaces confirms nothing", () => {
    expect(deleteNameMatches(" ", " ")).toBe(false);
  });
});

describe("who sees Excluir grupo (criterion 12)", () => {
  test.each([
    ["admin", true],
    ["coAdmin", false],
    ["scorekeeper", false],
    ["player", false],
  ] as const)("%s: %j", (role, expected) => {
    expect(canDeleteGroup(role)).toBe(expected);
  });
});

describe("the texts of a failed deletion", () => {
  test("the 403 has its own text (criterion 17)", () => {
    expect(deleteGroupErrorText(problem(403, "groups.forbidden"))).toBe(
      strings.deleteGroup.forbidden,
    );
  });

  test("without a network, the text the app already uses (criterion 18)", () => {
    expect(deleteGroupErrorText(new ApiFailure({ kind: "offline" }))).toBe(
      apiErrorKindTexts.offline,
    );
  });

  test("only the 404 of the group means it is already gone (criterion 16)", () => {
    expect(isGroupGone(problem(404, "groups.group-not-found"))).toBe(true);
    expect(isGroupGone(problem(403, "groups.forbidden"))).toBe(false);
    expect(isGroupGone(new ApiFailure({ kind: "offline" }))).toBe(false);
  });
});

describe("the dialog's reducer", () => {
  const open: DeleteGroupDialogState = { kind: "open", typed: "" };

  test("opens empty, keeps what is typed and drops it when closed (criterion 19)", () => {
    const typed = deleteGroupDialogReducer(
      deleteGroupDialogReducer(closedDeleteGroupDialog, { type: "opened" }),
      { type: "typed", text: "Racha" },
    );
    expect(typed).toEqual({ kind: "open", typed: "Racha" });
    const closed = deleteGroupDialogReducer(typed, { type: "closed" });
    expect(closed).toEqual(closedDeleteGroupDialog);
    expect(deleteGroupDialogReducer(closed, { type: "opened" })).toEqual(open);
  });

  test("typing into a closed dialog changes nothing", () => {
    expect(deleteGroupDialogReducer(closedDeleteGroupDialog, { type: "typed", text: "x" })).toBe(
      closedDeleteGroupDialog,
    );
  });
});
