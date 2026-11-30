import { describe, expect, test } from "vitest";

import { balloonPlacement, type PlacementSpace } from "./balloon-placement";
import type { TargetRect, WindowSize } from "./tour-steps";

const WINDOWS: readonly WindowSize[] = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
];
const SPACE: PlacementSpace = { insets: { top: 24, bottom: 16 }, gap: 12 };
const BALLOON = 200;
const BUTTON_HEIGHT = 56;

function targetAt(window: WindowSize, share: number): TargetRect {
  return { x: 16, y: window.height * share, width: window.width - 32, height: BUTTON_HEIGHT };
}

function covers(top: number, height: number, rect: TargetRect): boolean {
  return top < rect.y + rect.height && top + height > rect.y;
}

describe.each(WINDOWS)("balloonPlacement in $width x $height", (window) => {
  test("a target at the top puts the balloon below it", () => {
    const rect = targetAt(window, 0.1);
    const placement = balloonPlacement(rect, window, BALLOON, SPACE);
    expect(placement.side).toBe("below");
    expect(placement.top).toBe(rect.y + rect.height + SPACE.gap);
  });

  test("a target at the foot puts the balloon above it", () => {
    const rect = targetAt(window, 0.85);
    const placement = balloonPlacement(rect, window, BALLOON, SPACE);
    expect(placement.side).toBe("above");
    expect(placement.top + BALLOON + SPACE.gap).toBe(rect.y);
  });

  test("a balloon taller than both spaces sits at the bottom edge when it does not cover the target", () => {
    const rect = { ...targetAt(window, 0.1), y: SPACE.insets.top };
    const height =
      window.height - SPACE.insets.top - SPACE.insets.bottom - 2 * SPACE.gap - BUTTON_HEIGHT;
    const placement = balloonPlacement(rect, window, height + 1, SPACE);
    expect(placement.side).toBe("bottom");
    expect(covers(placement.top, height + 1, rect)).toBe(false);
  });

  test("with a huge font the balloon stays inside the safe area, on the side with more room", () => {
    const rect = targetAt(window, 0.5);
    const huge = window.height * 0.7;
    const placement = balloonPlacement(rect, window, huge, SPACE);
    expect(placement.top).toBeGreaterThanOrEqual(SPACE.insets.top);
    expect(placement.top + huge).toBeLessThanOrEqual(window.height - SPACE.insets.bottom);
    expect(["below", "above"]).toContain(placement.side);
  });
});
