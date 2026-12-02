import { describe, expect, it } from "vitest";

import { curves, durations, pressScale, pressedFillAlpha } from "./motion.data";

describe("motion tokens", () => {
  it("shrinks controls a little more than cards, and never to nothing", () => {
    expect(pressScale.control).toBe(0.97);
    expect(pressScale.card).toBe(0.98);
    expect(pressScale.control).toBeLessThan(pressScale.card);
  });

  it("keeps the press under 150 ms and the sheet out faster than in", () => {
    expect(durations.press).toBeLessThan(150);
    expect(durations.sheetOut).toBeLessThan(durations.sheetIn);
  });

  it("keeps the row fill faint and the curves as four control points", () => {
    expect(pressedFillAlpha).toBe(0.06);
    expect(curves.easeOut).toHaveLength(4);
    expect(curves.sheet).toHaveLength(4);
  });
});
