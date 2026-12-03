import { describe, expect, test } from "vitest";

import { pulledWithin, steppedBack } from "./circle-reach";
import type { SeparableCircle, SeparationRules } from "./circle-separation";

const REACH = 10;
const TOUCHING = REACH * 2;
const LIMIT = 5;
const FAR = 12;
const PRECISION = 3;

const circle = (x: number, y: number): SeparableCircle => ({
  x,
  y,
  parts: [{ dx: 0, dy: 0, radius: REACH }],
});
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

function rulesOf(circles: readonly SeparableCircle[]): SeparationRules<SeparableCircle> {
  return { anchors: circles, settle: (moved) => moved, gap: 0 };
}

describe("pulledWithin", () => {
  test("brings a circle that went too far back onto the ring, on its own side", () => {
    const origin = [{ x: 0, y: 0 }];
    const [pulled] = pulledWithin([circle(FAR, 0)], rulesOf(origin.map(() => circle(0, 0))), {
      origin,
      limit: LIMIT,
    });
    expect(distance(pulled as SeparableCircle, origin[0] as SeparableCircle)).toBeCloseTo(
      LIMIT,
      PRECISION,
    );
    expect(pulled?.x).toBeCloseTo(LIMIT, PRECISION);
  });

  test("leaves a circle within the limit where it is", () => {
    const circles = [circle(LIMIT - 1, 0)];
    expect(
      pulledWithin(circles, rulesOf(circles), { origin: [{ x: 0, y: 0 }], limit: LIMIT }),
    ).toBe(circles);
  });

  test("never pulls a circle onto another one", () => {
    // A wide neighbor sits over the whole ring: the circle stays where it went.
    const wide: SeparableCircle = { x: 0, y: 0, parts: [{ dx: 0, dy: 0, radius: FAR }] };
    const circles = [circle(FAR + REACH, 0), wide];
    const origin = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];
    const anchors = [circle(1, 0), circle(0, 0)];
    const pulled = pulledWithin(
      circles,
      { ...rulesOf(anchors), anchors },
      { origin, limit: LIMIT },
    );
    expect(pulled).toEqual(circles);
  });
});

describe("steppedBack", () => {
  test("a circle pushed with nothing around goes back home", () => {
    const home = [{ x: 0, y: 0 }];
    const [back] = steppedBack([circle(FAR, 0)], rulesOf([circle(0, 0)]), home);
    expect(back?.x).toBeCloseTo(0, PRECISION);
  });

  test("stops short of a neighbor it would cover", () => {
    const circles = [circle(TOUCHING + FAR, 0), circle(0, 0)];
    const home = [
      { x: TOUCHING / 2, y: 0 },
      { x: 0, y: 0 },
    ];
    const [back] = steppedBack(circles, rulesOf([circle(1, 0), circle(0, 0)]), home);
    expect(back?.x).toBeGreaterThanOrEqual(TOUCHING);
    expect(back?.x).toBeLessThan(TOUCHING + FAR);
  });

  test("stays when the names do not allow it", () => {
    const circles = [circle(FAR, 0)];
    const back = steppedBack(circles, rulesOf([circle(0, 0)]), [{ x: 0, y: 0 }], () => false);
    expect(back).toBe(circles);
  });
});
