import { describe, expect, test } from "vitest";

import { drawStrings } from "../../../strings/draw.pt-BR";
import type { StartFromDrawError } from "../session/start-from-draw";
import { startRecoveryOf } from "./start-recovery";

describe("what the 08 offers after the summary of the court failed (R103, question 305)", () => {
  test("court-unread (429 spent, 5xx, 20 s): try again and start anyway", () => {
    expect(startRecoveryOf("court-unread", "read")).toBe("retry-or-start-anyway");
  });

  test("no-account (401): start anyway, with nothing to try again", () => {
    expect(startRecoveryOf("no-account", "read")).toBe("start-anyway");
  });

  test("no-permission (403): only the reason", () => {
    expect(startRecoveryOf("no-permission", "read")).toBe("none");
  });

  test("the failures of the start itself offer nothing", () => {
    const others: readonly StartFromDrawError[] = [
      "other-round-match-open",
      "other-account",
      "match-open",
      "close-other-failed",
      "failed",
    ];
    for (const error of others) expect(startRecoveryOf(error, "read")).toBe("none");
    expect(startRecoveryOf(null, "read")).toBe("none");
  });

  test("an attempt that already skipped the summary is never offered again", () => {
    expect(startRecoveryOf("no-account", "skipped")).toBe("none");
    expect(startRecoveryOf("court-unread", "skipped")).toBe("none");
  });

  test("the two actions have their pt-BR labels", () => {
    expect(drawStrings.preGame.retry).toBe("Tentar de novo");
    expect(drawStrings.preGame.startAnyway).toBe("Começar mesmo assim");
  });
});
