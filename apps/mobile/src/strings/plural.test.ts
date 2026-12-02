import { describe, expect, it } from "vitest";

import { plural } from "./plural";

describe("plural", () => {
  it.each([
    [0, "0 partidas"],
    [1, "1 partida"],
    [2, "2 partidas"],
  ])("writes %i as %s", (amount, expected) => {
    expect(plural(amount, "partida", "partidas")).toBe(expected);
  });
});
