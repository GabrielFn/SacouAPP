import { describe, expect, test } from "vitest";

import { separateCircles, type SeparableCircle } from "./circle-separation";

const REACH = 10;
const TOUCHING = REACH * 2;
const NO_GAP = 0;
const PRECISION = 3;
const LOW_EDGE = 0;
const FAR_RIGHT = 100;
/** Rounding room when a distance is compared with the touching distance. */
const TOLERANCE = 1e-3;

interface TestCircle extends SeparableCircle {
  readonly id: string;
}

const circle = (id: string, x: number, y: number): TestCircle => ({
  id,
  x,
  y,
  parts: [{ dx: 0, dy: 0, radius: REACH }],
});
const free = (moved: TestCircle) => moved;
const distance = (a: SeparableCircle, b: SeparableCircle) => Math.hypot(a.x - b.x, a.y - b.y);

describe("separateCircles", () => {
  test("leaves circles that do not cover each other where they are", () => {
    const circles = [circle("a", 0, 0), circle("b", TOUCHING, 0)];
    expect(separateCircles(circles, { anchors: circles, settle: free, gap: NO_GAP })).toEqual(
      circles,
    );
  });

  test("moves two covering circles apart, half each, along the line of their points", () => {
    const circles = [circle("a", 0, 0), circle("b", 0, 4)];
    const [a, b] = separateCircles(circles, { anchors: circles, settle: free, gap: NO_GAP });
    expect(a?.x).toBeCloseTo(0, PRECISION);
    expect(b?.x).toBeCloseTo(0, PRECISION);
    expect(a?.y).toBeCloseTo(-8, PRECISION);
    expect(b?.y).toBeCloseTo(12, PRECISION);
  });

  test("a circle pinned at an edge stays and the other one takes the whole way", () => {
    const circles = [circle("a", 0, LOW_EDGE), circle("b", 0, 4)];
    // Both on a lane (x held at 0), so the only way apart is along it.
    const atEdge = (moved: TestCircle) => ({ ...moved, x: 0, y: Math.max(LOW_EDGE, moved.y) });
    const [a, b] = separateCircles(circles, { anchors: circles, settle: atEdge, gap: NO_GAP });
    expect(a?.y).toBeCloseTo(LOW_EDGE, PRECISION);
    expect(b?.y).toBeCloseTo(TOUCHING, PRECISION);
  });

  test("moves along one axis when the line would push a circle past a neighbor", () => {
    // "b" sits just left of "c" and covers "a": moving along the line a-b would put it right of "c".
    const circles = [circle("a", 0, 0), circle("b", 8, 4), circle("c", 12, 60)];
    const separated = separateCircles(circles, { anchors: circles, settle: free, gap: NO_GAP });
    const [a, b, c] = separated as [TestCircle, TestCircle, TestCircle];
    expect(distance(a, b)).toBeGreaterThanOrEqual(TOUCHING - TOLERANCE);
    expect(b.x).toBeLessThan(c.x);
    expect(a.x).toBeLessThan(b.x);
  });

  test("two circles on the same point still part, always the same way", () => {
    const circles = [circle("a", 5, 5), circle("b", 5, 5)];
    const once = separateCircles(circles, { anchors: circles, settle: free, gap: NO_GAP });
    const twice = separateCircles(circles, { anchors: circles, settle: free, gap: NO_GAP });
    expect(distance(once[0] as TestCircle, once[1] as TestCircle)).toBeCloseTo(TOUCHING, PRECISION);
    expect(once).toEqual(twice);
  });
});

describe("separateCircles when no way works", () => {
  test("takes the first way when none of them keeps the order of the points", () => {
    // The zone always puts "a" right of "b", so no way keeps "a" left of "b".
    const circles = [circle("a", 0, 0), circle("b", 5, 0)];
    const pastB = (moved: TestCircle) => (moved.id === "a" ? { ...moved, x: FAR_RIGHT } : moved);
    const [a, b] = separateCircles(circles, { anchors: circles, settle: pastB, gap: NO_GAP }) as [
      TestCircle,
      TestCircle,
    ];
    expect(a.x).toBeGreaterThan(b.x);
    expect(distance(a, b)).toBeGreaterThanOrEqual(TOUCHING - TOLERANCE);
  });

  test("gives up after the passes, circles still covering, when the zone undoes every move", () => {
    const circles = [circle("a", 0, 0), circle("b", 0, 4)];
    const back = (moved: TestCircle) => circles.find(({ id }) => id === moved.id) as TestCircle;
    const separated = separateCircles(circles, { anchors: circles, settle: back, gap: NO_GAP });
    expect(separated).toEqual(circles);
    expect(distance(...(separated as [TestCircle, TestCircle]))).toBeLessThan(TOUCHING);
  });
});

describe("separateCircles with badges and a gap (R107)", () => {
  const GAP = 4;
  /** A badge of radius 5 at the top right corner, 8 px across and up from the center. */
  const BADGE = { dx: 8, dy: -8, radius: 5 };
  const badged = (id: string, x: number, y: number): TestCircle => ({
    ...circle(id, x, y),
    parts: [{ dx: 0, dy: 0, radius: REACH }, BADGE],
  });
  const air = (a: TestCircle, b: TestCircle) =>
    Math.min(
      ...a.parts.flatMap((p) =>
        b.parts.map(
          (q) => Math.hypot(a.x + p.dx - b.x - q.dx, a.y + p.dy - b.y - q.dy) - p.radius - q.radius,
        ),
      ),
    );

  test("circles that only touch move apart until the gap is between them", () => {
    const circles = [circle("a", 0, 0), circle("b", TOUCHING, 0)];
    const [a, b] = separateCircles(circles, { anchors: circles, settle: free, gap: GAP });
    expect(distance(a as TestCircle, b as TestCircle)).toBeCloseTo(TOUCHING + GAP, PRECISION);
  });

  test("a badge pointing at the neighbor keeps off it, though the circles alone are apart", () => {
    // The neighbor stands up and to the right, where the badge points: the circles alone keep the gap.
    const circles = [badged("setter", 0, 0), circle("middle", 18, -18)];
    expect(distance(circles[0] as TestCircle, circles[1] as TestCircle)).toBeGreaterThan(
      TOUCHING + GAP,
    );
    const [setter, middle] = separateCircles(circles, { anchors: circles, settle: free, gap: GAP });
    expect(air(setter as TestCircle, middle as TestCircle)).toBeGreaterThanOrEqual(GAP - TOLERANCE);
  });

  test("a badge pointing away lets the circles stand as close as the gap", () => {
    const circles = [badged("setter", TOUCHING + GAP, 0), circle("middle", 0, 0)];
    expect(separateCircles(circles, { anchors: circles, settle: free, gap: GAP })).toEqual(circles);
  });
});
