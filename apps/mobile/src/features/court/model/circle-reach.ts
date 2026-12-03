import { HALF } from "../court.data";
import {
  covering,
  keepsOrder,
  type CircleAnchor,
  type SeparableCircle,
  type SeparationRules,
} from "./circle-separation";

// After the stacks are parted (`circle-separation.ts`): no circle farther than the limit from its
// point, and none farther from where it stood than parting needed (R107, Gabriel, question 332).

/** Below this, in pixels, two places count as the same. */
const TOUCH = 1e-6;

/** The circle at `index` may stand there: where the zone lets it, off every other circle, in order. */
function standsFree<T extends SeparableCircle>(
  tried: readonly T[],
  index: number,
  { anchors, settle, gap }: SeparationRules<T>,
  before: readonly T[],
): boolean {
  const spot = tried[index] as T;
  const kept = settle(spot);
  return (
    Math.hypot(kept.x - spot.x, kept.y - spot.y) <= TOUCH &&
    tried.every((other, at) => at === index || !covering(spot, other, gap)) &&
    keepsOrder(tried, anchors, before)
  );
}

/** Points tried on the ring around the origin of a circle that went too far: one per degree. */
const RING_POINTS = 360;
const FULL_TURN = HALF * Math.PI;
const RING: readonly CircleAnchor[] = Array.from({ length: RING_POINTS }, (_, step) => ({
  x: Math.cos((FULL_TURN * step) / RING_POINTS),
  y: Math.sin((FULL_TURN * step) / RING_POINTS),
}));

/** How far each circle may stand from its origin (its point of the formation), and that origin. */
export interface ShiftBound {
  readonly origin: readonly CircleAnchor[];
  /** The farthest from its origin, in pixels. */
  readonly limit: number;
}

/**
 * The circles with each one that parting took farther than `limit` from its origin brought back onto
 * the ring at `limit`, at the point nearest to where it stood that covers no other circle and keeps
 * every order; a circle with no such point stays (two circles never cover one another). Parting
 * moves pairs one at a time and can overshoot; this finds the corner between two neighbors that it
 * misses (R107, Gabriel, question 332: no circle more than 1 m from its point).
 */
export function pulledWithin<T extends SeparableCircle>(
  circles: readonly T[],
  rules: SeparationRules<T>,
  { origin, limit }: ShiftBound,
): readonly T[] {
  return circles.reduce<readonly T[]>((current, _, index) => {
    const circle = current[index] as T;
    const from = origin[index] as CircleAnchor;
    if (Math.hypot(circle.x - from.x, circle.y - from.y) <= limit + TOUCH) return current;
    const nearest = [...RING]
      .map((way) => ({ ...circle, x: from.x + way.x * limit, y: from.y + way.y * limit }))
      .sort(
        (a, b) =>
          Math.hypot(a.x - circle.x, a.y - circle.y) - Math.hypot(b.x - circle.x, b.y - circle.y),
      )
      .map((spot) => current.map((other, at) => (at === index ? spot : other)))
      .find((tried) => standsFree(tried, index, rules, current));
    return nearest ?? current;
  }, circles);
}

/** How finely a circle steps back toward its home: a quarter of the way at a time. */
const RETURN_STEPS = 4;

/**
 * The circles with each one that parting left away from `home` (a neighbor carried past a circle
 * that later came back, R107) moved back toward it as far as it may: covering no other circle,
 * keeping every order and passing `allowed` (the names, for the placement).
 */
export function steppedBack<T extends SeparableCircle>(
  circles: readonly T[],
  rules: SeparationRules<T>,
  home: readonly CircleAnchor[],
  allowed: (tried: readonly T[], index: number) => boolean = () => true,
): readonly T[] {
  return circles.reduce<readonly T[]>((current, _, index) => {
    const circle = current[index] as T;
    const to = home[index] as CircleAnchor;
    if (Math.hypot(circle.x - to.x, circle.y - to.y) <= TOUCH) return current;
    const back = Array.from({ length: RETURN_STEPS }, (__, step) => {
      const share = (RETURN_STEPS - step) / RETURN_STEPS;
      const spot = {
        ...circle,
        x: circle.x + (to.x - circle.x) * share,
        y: circle.y + (to.y - circle.y) * share,
      };
      return current.map((other, at) => (at === index ? spot : other));
    }).find((tried) => standsFree(tried, index, rules, current) && allowed(tried, index));
    return back ?? current;
  }, circles);
}
