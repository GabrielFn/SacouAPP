import { describe, expect, test } from "vitest";

import type { GroupRole } from "../../../services/api/sacou-api";
import { takeOverActionOf, takeOverOfferOf, writesCourt } from "./take-over-offer";

const open = () => undefined;

describe("who is offered to take the court over (R103, F2)", () => {
  test.each<[GroupRole, boolean]>([
    ["admin", true],
    ["coAdmin", true],
    ["scorekeeper", true],
    ["player", false],
  ])("%s writes the court: %s", (role, expected) => {
    expect(writesCourt(role)).toBe(expected);
    expect(takeOverOfferOf(role, open).kind).toBe(expected ? "offered" : "not-allowed");
  });

  test("a player never gets the button, even before the round is read", () => {
    const offer = takeOverOfferOf("player", null);
    expect(offer).toEqual({ kind: "not-allowed" });
    expect(takeOverActionOf(offer)).toBeNull();
  });

  test("no button while the role or the round is not known", () => {
    expect(takeOverOfferOf(undefined, open)).toEqual({ kind: "pending" });
    expect(takeOverOfferOf("admin", null)).toEqual({ kind: "pending" });
    expect(takeOverActionOf(takeOverOfferOf(undefined, open))).toBeNull();
  });

  test("the offered action is the one passed in", () => {
    expect(takeOverActionOf(takeOverOfferOf("scorekeeper", open))).toBe(open);
  });
});
