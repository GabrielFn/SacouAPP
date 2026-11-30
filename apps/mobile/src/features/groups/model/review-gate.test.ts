import { describe, expect, test } from "vitest";

import { reviewGate, reviewHeader, type ReviewReads } from "./review-gate";

type RoundRead = NonNullable<ReviewReads["round"]>;

const loading: RoundRead = { data: undefined, error: null };
const failed: RoundRead = { data: undefined, error: new Error("round") };
const loaded = (localDate: string): RoundRead => ({ data: { localDate }, error: null });

function modelWith(round: RoundRead | null): ReviewReads {
  return {
    group: { data: { name: "Racha de terça" }, error: null },
    members: { data: [], error: null },
    levels: { data: [], error: null },
    round,
    allowed: true,
  };
}

describe("19b opened from the draw waits for the list of the round (criterion 68)", () => {
  test("without a round it is ready as soon as the group reads are", () => {
    expect(reviewGate(modelWith(null))).toEqual({ kind: "ready" });
  });

  test("the round loading: still waiting", () => {
    expect(reviewGate(modelWith(loading))).toEqual({ kind: "waiting", failure: null });
  });

  test("the round failed: the error, with Tentar de novo", () => {
    expect(reviewGate(modelWith(failed))).toEqual({ kind: "waiting", failure: failed.error });
  });

  test("the header names the round: Racha de terça · rodada de qui 3/12", () => {
    expect(reviewHeader(modelWith(loaded("2026-12-03")))).toBe(
      "Racha de terça · rodada de qui 3/12",
    );
    expect(reviewHeader(modelWith(null))).toBe("Racha de terça · membros");
  });
});
