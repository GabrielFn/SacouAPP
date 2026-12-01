import { describe, expect, it } from "vitest";

import { attackLineLength } from "./attack-line";

describe("attackLineLength", () => {
  it("takes the two frames off the side", () => {
    expect(attackLineLength(200, 3)).toBe(194);
    expect(attackLineLength(320, 3)).toBe(314);
  });

  it("is zero for an empty or tiny square, never negative", () => {
    expect(attackLineLength(0, 3)).toBe(0);
    expect(attackLineLength(5, 3)).toBe(0);
  });

  it("follows the side when the square is measured again", () => {
    expect(attackLineLength(240, 3)).not.toBe(attackLineLength(210, 3));
  });
});
