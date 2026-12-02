import { HALF } from "../court.data";

/** A circle of one team, in pixels, with the room of its badges. */
export interface SeparableCircle {
  readonly x: number;
  readonly y: number;
  readonly reach: number;
}

/** Where a circle would stand on the formation alone: it gives the way two circles move apart. */
export interface CircleAnchor {
  readonly x: number;
  readonly y: number;
}

export interface SeparationRules<T extends SeparableCircle> {
  /** The point of the formation of each circle, in the same order as the circles. */
  readonly anchors: readonly CircleAnchor[];
  /** Puts a moved circle back where it may stand (inside the zone, out of the column). */
  readonly settle: (circle: T) => T;
}

/** Enough to close a gap of a few pixels; the deficit halves at worst on each pass. */
const MAX_PASSES = 60;
/** Below this, in pixels, two circles count as touching and two points as the same. */
const TOUCH = 1e-6;
const FALLBACK_WAY: CircleAnchor = { x: 0, y: 1 };
/** Direction taken when two points are the same on an axis: the first circle goes the positive way. */
const DEFAULT_DIRECTION = 1;

function unit(x: number, y: number): CircleAnchor | null {
  const length = Math.hypot(x, y);
  return length < TOUCH ? null : { x: x / length, y: y / length };
}

/** The sign of a difference, with `0` for two values closer than a touch. */
function signOf(value: number): number {
  return Math.abs(value) < TOUCH ? 0 : Math.sign(value);
}

/**
 * The ways `first` may move away from `second`, best first: the line between their points of the
 * formation, then across or along the court alone. Moving along one axis never makes a circle cross
 * a neighbor on the other axis.
 */
function waysApart(
  first: SeparableCircle,
  second: SeparableCircle,
  [a, b]: readonly [CircleAnchor, CircleAnchor],
): readonly CircleAnchor[] {
  const line =
    unit(a.x - b.x, a.y - b.y) ?? unit(first.x - second.x, first.y - second.y) ?? FALLBACK_WAY;
  const across = signOf(a.x - b.x) || signOf(first.x - second.x) || DEFAULT_DIRECTION;
  const along = signOf(a.y - b.y) || signOf(first.y - second.y) || DEFAULT_DIRECTION;
  return [line, { x: 0, y: along }, { x: across, y: 0 }];
}

/** How far apart along `way` the two centers must still go so the circles only touch. */
function missingSpread(first: SeparableCircle, second: SeparableCircle, way: CircleAnchor) {
  const needed = first.reach + second.reach;
  const dx = first.x - second.x;
  const dy = first.y - second.y;
  if (Math.hypot(dx, dy) >= needed - TOUCH) {
    return 0;
  }
  const along = dx * way.x + dy * way.y;
  return -along + Math.sqrt(along * along - (dx * dx + dy * dy) + needed * needed);
}

function moved<T extends SeparableCircle>(circle: T, way: CircleAnchor, distance: number): T {
  return { ...circle, x: circle.x + way.x * distance, y: circle.y + way.y * distance };
}

/**
 * Every pair keeps the order of its points of the formation, on both axes: who is in front, behind,
 * left or right of whom still is, so the overlap rule of the rotation still reads (ADR 0052). A pair
 * that the zone already put out of that order (a circle brought in from an edge) is left free.
 */
function keepsOrder(
  circles: readonly SeparableCircle[],
  anchors: readonly CircleAnchor[],
  start: readonly SeparableCircle[],
): boolean {
  const kept = (now: number, then: number, planned: number) =>
    signOf(planned) === 0 || signOf(then) !== signOf(planned) || signOf(now) === signOf(planned);
  return circles.every((circle, i) =>
    circles.slice(i + 1).every((other, offset) => {
      const j = i + 1 + offset;
      const [before, otherBefore] = [start[i], start[j]] as [SeparableCircle, SeparableCircle];
      const [anchor, otherAnchor] = [anchors[i], anchors[j]] as [CircleAnchor, CircleAnchor];
      return (
        kept(circle.x - other.x, before.x - otherBefore.x, anchor.x - otherAnchor.x) &&
        kept(circle.y - other.y, before.y - otherBefore.y, anchor.y - otherAnchor.y)
      );
    }),
  );
}

interface PairMove<T extends SeparableCircle> {
  readonly circles: readonly T[];
  readonly i: number;
  readonly j: number;
}

/** The two circles moved apart, each half the way, by the first way that keeps every order. */
function pushedApart<T extends SeparableCircle>(
  { circles, i, j }: PairMove<T>,
  { anchors, settle }: SeparationRules<T>,
  start: readonly T[],
): readonly T[] | null {
  const first = circles[i] as T;
  const second = circles[j] as T;
  const pair = [anchors[i] as CircleAnchor, anchors[j] as CircleAnchor] as const;
  const tries = waysApart(first, second, pair).flatMap((way) => {
    const spread = missingSpread(first, second, way);
    if (spread <= TOUCH) return [];
    return [
      circles.map((circle, index) => {
        if (index === i) return settle(moved(first, way, spread / HALF));
        if (index === j) return settle(moved(second, way, -spread / HALF));
        return circle;
      }),
    ];
  });
  if (tries.length === 0) return null;
  // When no way keeps the order, the first one (the line) is taken anyway: ending the cover matters
  // more than an order that the zone itself has already broken in that case.
  return tries.find((tried) => keepsOrder(tried, anchors, start)) ?? (tries[0] as readonly T[]);
}

/** One pass over every pair, in the order given: returns `null` when no pair overlapped. */
function separationPass<T extends SeparableCircle>(
  circles: readonly T[],
  rules: SeparationRules<T>,
  start: readonly T[],
): readonly T[] | null {
  const pairs = circles.flatMap((_, i) =>
    circles.slice(i + 1).map((__, offset) => [i, i + 1 + offset] as const),
  );
  const result = pairs.reduce<{ circles: readonly T[]; changed: boolean }>(
    (state, [i, j]) => {
      const next = pushedApart({ circles: state.circles, i, j }, rules, start);
      return next === null ? state : { circles: next, changed: true };
    },
    { circles, changed: false },
  );
  return result.changed ? result.circles : null;
}

/**
 * Circles of one team that cover one another move apart, each half the way, until none covers
 * another (a stack of the 5x1 at the net, R107): along the line of their points of the formation,
 * or along one axis when that line would make a circle cross a neighbor. A circle pinned at an edge
 * stays, and the other one takes the rest of the way on the next passes. No random number: the same
 * circles always give the same places.
 */
export function separateCircles<T extends SeparableCircle>(
  circles: readonly T[],
  rules: SeparationRules<T>,
): readonly T[] {
  const settleFrom = (current: readonly T[], passesLeft: number): readonly T[] => {
    const next = passesLeft === 0 ? null : separationPass(current, rules, circles);
    return next === null ? current : settleFrom(next, passesLeft - 1);
  };
  // After MAX_PASSES the circles come back as they are, even if the zone keeps some covering: a
  // bounded loop that ends with an overlap is better than one that never ends.
  return settleFrom(circles, MAX_PASSES);
}
