import { describe, expect, test } from "vitest";

import type { GroupRole } from "../../../services/api/sacou-api";
import {
  roleReadOf,
  takeOverActionOf,
  takeOverOfferOf,
  writesCourt,
  type RoleRead,
} from "./take-over-offer";

const open = () => undefined;
const known = (role: GroupRole): RoleRead => ({ status: "known", role });
const READING: RoleRead = { status: "reading" };
const UNREAD: RoleRead = { status: "unread" };

describe("who is offered to take the court over (R103, F2)", () => {
  test.each<[GroupRole, boolean]>([
    ["admin", true],
    ["coAdmin", true],
    ["scorekeeper", true],
    ["player", false],
  ])("%s writes the court: %s", (role, expected) => {
    expect(writesCourt(role)).toBe(expected);
    expect(takeOverOfferOf(known(role), open).kind).toBe(expected ? "offered" : "not-allowed");
  });

  test("a player never gets the button, even before the round is read", () => {
    const offer = takeOverOfferOf(known("player"), null);
    expect(offer).toEqual({ kind: "not-allowed" });
    expect(takeOverActionOf(offer)).toBeNull();
  });

  test("no button while the role or the round is not known", () => {
    expect(takeOverOfferOf(READING, open)).toEqual({ kind: "pending" });
    expect(takeOverOfferOf(known("admin"), null)).toEqual({ kind: "pending" });
    expect(takeOverActionOf(takeOverOfferOf(READING, open))).toBeNull();
  });

  test("a role that could not be read is unconfirmed, never a wait without end", () => {
    const offer = takeOverOfferOf(UNREAD, open);
    expect(offer).toEqual({ kind: "unconfirmed" });
    expect(takeOverActionOf(offer)).toBeNull();
  });

  test("the group query in error with no role is unread; a role already read wins", () => {
    expect(roleReadOf({ data: undefined, isError: true })).toEqual(UNREAD);
    expect(roleReadOf({ data: undefined, isError: false })).toEqual(READING);
    expect(roleReadOf({ data: { role: "admin" }, isError: true })).toEqual(known("admin"));
  });

  test("the offered action is the one passed in", () => {
    expect(takeOverActionOf(takeOverOfferOf(known("scorekeeper"), open))).toBe(open);
  });
});
