import { describe, expect, test } from "vitest";

import type { RatingReviewModel } from "../hooks/use-rating-review";
import { reviewGate, reviewHeader } from "./review-gate";

interface Read {
  readonly data: unknown;
  readonly error: Error | null;
}

const ok = (data: unknown): Read => ({ data, error: null });
const loading: Read = { data: undefined, error: null };
const failed: Read = { data: undefined, error: new Error("round") };

function modelWith(round: Read | null): RatingReviewModel {
  return {
    group: ok({ name: "Racha de terça", role: "admin" }),
    members: ok([]),
    levels: ok([]),
    round,
    allowed: true,
  } as unknown as RatingReviewModel;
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

  test("the header names the round: Racha de terça · rodada de ter 3/12", () => {
    expect(reviewHeader(modelWith(ok({ localDate: "2026-12-03" })))).toBe(
      "Racha de terça · rodada de qui 3/12",
    );
    expect(reviewHeader(modelWith(null))).toBe("Racha de terça · membros");
  });
});
