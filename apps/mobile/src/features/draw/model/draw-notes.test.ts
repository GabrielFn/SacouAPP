import { describe, expect, test } from "vitest";

import { drawFlowReducer, initialDrawFlowState, type DrawFlowState } from "./draw-flow.reducer";
import { drawNotesStrip, shouldMarkPendingNotes, type DrawNotesInput } from "./draw-notes";
import { G1_ANSWER, drawnG1 } from "./draw.test.fixture";

const base: DrawNotesInput = {
  canRate: true,
  drawn: true,
  pending: 4,
  confirmed: 14,
  drawnWithPendingNotes: false,
};

describe("the strip of the draw notes on screen 07 (criterion 67)", () => {
  test("14 confirmed, 4 pending: 4 dos 14", () => {
    expect(drawNotesStrip(base)).toEqual({ kind: "pending", pending: 4, confirmed: 14 });
  });

  test.each<[string, Partial<DrawNotesInput>]>([
    ["K = 0", { pending: 0 }],
    ["the notes loading or failed", { pending: undefined }],
    ["Placar or Jogador", { canRate: false }],
    ["Montar times (the draw off)", { drawn: false }],
  ])("%s: no strip", (_name, change) => {
    expect(drawNotesStrip({ ...base, ...change })).toBeNull();
  });
});

describe("back from 19b (criterion 69)", () => {
  test("drawn with pending notes and now K = 0: Notas conferidas", () => {
    expect(drawNotesStrip({ ...base, pending: 0, drawnWithPendingNotes: true })).toEqual({
      kind: "reviewed",
    });
  });

  test("still K > 0: the new K", () => {
    expect(drawNotesStrip({ ...base, pending: 2, drawnWithPendingNotes: true })).toEqual({
      kind: "pending",
      pending: 2,
      confirmed: 14,
    });
  });

  test("the mark is asked once, only while the pending strip shows", () => {
    const pending = drawNotesStrip(base);
    expect(shouldMarkPendingNotes(pending, false)).toBe(true);
    expect(shouldMarkPendingNotes(pending, true)).toBe(false);
    expect(shouldMarkPendingNotes({ kind: "reviewed" }, false)).toBe(false);
    expect(shouldMarkPendingNotes(null, false)).toBe(false);
  });
});

describe("the reducer keeps only drawnWithPendingNotes (frontend.md, rule 1)", () => {
  const marked = (state: DrawFlowState) =>
    drawFlowReducer(state, { type: "pending-notes-shown" }).drawnWithPendingNotes;

  test("no teams yet: nothing to mark", () => {
    expect(marked(initialDrawFlowState)).toBe(false);
  });

  test("marked while the teams show with K > 0", () => {
    expect(marked(drawnG1())).toBe(true);
  });

  test("the teams do not change by themselves; Sortear de novo clears the mark", () => {
    const shown = drawFlowReducer(drawnG1(), { type: "pending-notes-shown" });
    expect(shown.arrangement).toEqual(drawnG1().arrangement);
    const redrawn = drawFlowReducer(shown, { type: "drawn", answer: G1_ANSWER });
    expect(redrawn.drawnWithPendingNotes).toBe(false);
    expect(drawNotesStrip({ ...base, pending: 0, drawnWithPendingNotes: false })).toBeNull();
  });
});
