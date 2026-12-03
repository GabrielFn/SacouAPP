import { HALF } from "../court.data";

/**
 * One round piece of a marker, in pixels from its center: the circle itself (at 0, 0) or a badge
 * that sticks out of a corner of it (the L of the setter, the ball of the server, the Lí).
 */
export interface CirclePart {
  readonly dx: number;
  readonly dy: number;
  readonly radius: number;
}

/** A marker of one team, in pixels: its center and the round pieces it is drawn with. */
export interface SeparableCircle {
  readonly x: number;
  readonly y: number;
  readonly parts: readonly CirclePart[];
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
  /** The air kept between two markers once apart, in pixels. */
  readonly gap: number;
}

/** Enough to close a gap of a few pixels; the deficit halves at worst on each pass. */
const MAX_PASSES = 60;
/** Below this, in pixels, two circles count as touching and two points as the same. */
const TOUCH = 1e-6;
const FALLBACK_WAY: CircleAnchor = { x: 0, y: 1 };
/** Direction taken when two points are the same on an axis: the first circle goes the positive way. */
const DEFAULT_DIRECTION = 1;
/** How far past a moved circle a carried neighbor stands, in pixels: enough to tell their order. */
export const ORDER_ROOM = 1;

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

interface PartPair {
  readonly dx: number;
  readonly dy: number;
  readonly needed: number;
}

/** Every piece of `first` against every piece of `second`: how far apart they are and must be. */
function partPairs(first: SeparableCircle, second: SeparableCircle, gap: number): PartPair[] {
  return first.parts.flatMap((a) =>
    second.parts.map((b) => ({
      dx: first.x + a.dx - (second.x + b.dx),
      dy: first.y + a.dy - (second.y + b.dy),
      needed: a.radius + b.radius + gap,
    })),
  );
}

/** Two markers cover one another (or stand closer than the gap) through some of their pieces. */
function covering(first: SeparableCircle, second: SeparableCircle, gap: number): boolean {
  return partPairs(first, second, gap).some(
    ({ dx, dy, needed }) => Math.hypot(dx, dy) < needed - TOUCH,
  );
}

/** How far apart along `way` one pair of pieces must still go so they only keep the gap. */
function pairSpread({ dx, dy, needed }: PartPair, way: CircleAnchor): number {
  if (Math.hypot(dx, dy) >= needed - TOUCH) {
    return 0;
  }
  const along = dx * way.x + dy * way.y;
  return -along + Math.sqrt(along * along - (dx * dx + dy * dy) + needed * needed);
}

/** How far apart along `way` the two centers must still go so no piece covers another. */
function missingSpread(
  first: SeparableCircle,
  second: SeparableCircle,
  way: CircleAnchor,
  gap: number,
): number {
  return partPairs(first, second, gap).reduce(
    (most, pair) => Math.max(most, pairSpread(pair, way)),
    0,
  );
}

function moved<T extends SeparableCircle>(circle: T, way: CircleAnchor, distance: number): T {
  return { ...circle, x: circle.x + way.x * distance, y: circle.y + way.y * distance };
}

/**
 * Every pair keeps the order of its points of the formation, on both axes: who is in front, behind,
 * left or right of whom still is, so the overlap rule of the rotation still reads (ADR 0052). A pair
 * that the zone already put out of that order (a circle brought in from an edge) is left free.
 */
export function keepsOrder(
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

function farthestOf(circles: readonly SeparableCircle[], start: readonly SeparableCircle[]): number {
  return circles.reduce((most, circle, index) => {
    const from = start[index] as SeparableCircle;
    return Math.max(most, Math.hypot(circle.x - from.x, circle.y - from.y));
  }, 0);
}

type Axis = "x" | "y";
const AXES: readonly Axis[] = ["x", "y"];

/**
 * A third circle that `mover` would pass on one axis is carried along, just past it, so the order of
 * their points still holds: a circle may then leave a stack by the short way even with a neighbor
 * close on that side (R107, Gabriel, question 332).
 */
function carriedPast<T extends SeparableCircle>(
  circles: readonly T[],
  movers: readonly number[],
  { anchors, settle }: Pick<SeparationRules<T>, "anchors" | "settle">,
  start: readonly T[],
): readonly T[] {
  return circles.map((circle, k) => {
    if (movers.includes(k)) return circle;
    const carried = movers.reduce<T>((current, m) => {
      const mover = circles[m] as T;
      return AXES.reduce<T>((at, axis) => {
        const planned = signOf((anchors[k] as CircleAnchor)[axis] - (anchors[m] as CircleAnchor)[axis]);
        const then = signOf((start[k] as T)[axis] - (start[m] as T)[axis]);
        const now = signOf(at[axis] - mover[axis]);
        return planned === 0 || then !== planned || now === planned
          ? at
          : { ...at, [axis]: mover[axis] + planned * ORDER_ROOM };
      }, current);
    }, circle);
    return carried === circle ? circle : settle(carried);
  });
}

interface PairTry<T> {
  readonly parted: readonly T[];
  /** The farthest any circle now stands from where it stood before the separation. */
  readonly cost: number;
  /** The two circles no longer cover one another. */
  readonly clears: boolean;
}

function cheapest<T>(tries: readonly PairTry<T>[]): PairTry<T> | null {
  return tries.reduce<PairTry<T> | null>(
    (best, tried) => (best === null || tried.cost < best.cost - TOUCH ? tried : best),
    null,
  );
}

/**
 * The two circles moved apart, each half the way (one held by the edge of the zone leaves the rest
 * to the other), by the way that keeps every order and takes no circle farther than it must.
 */
function pushedApart<T extends SeparableCircle>(
  { circles, i, j }: PairMove<T>,
  rules: SeparationRules<T>,
  start: readonly T[],
): readonly T[] | null {
  const { anchors, settle, gap } = rules;
  const first = circles[i] as T;
  const second = circles[j] as T;
  if (!covering(first, second, gap)) return null;
  const pair = [anchors[i] as CircleAnchor, anchors[j] as CircleAnchor] as const;
  const tries = waysApart(first, second, pair).flatMap<PairTry<T>>((way) => {
    const spread = missingSpread(first, second, way, gap);
    if (spread <= TOUCH) return [];
    const firstMoved = settle(moved(first, way, spread / HALF));
    const taken = (firstMoved.x - first.x) * way.x + (firstMoved.y - first.y) * way.y;
    const secondMoved = settle(moved(second, way, -(spread - Math.max(0, taken))));
    const pushed = circles.map((circle, index) => {
      if (index === i) return firstMoved;
      if (index === j) return secondMoved;
      return circle;
    });
    const clears = !covering(firstMoved, secondMoved, gap);
    return [pushed, carriedPast(pushed, [i, j], rules, start)].map((parted) => ({
      parted,
      cost: farthestOf(parted, start),
      clears,
    }));
  });
  const line = tries[0];
  if (line === undefined) return null;
  // Of the ways that keep every order, one that ends the cover and takes no circle as far from where
  // it stood (the line first when two are as good: Gabriel, question 332); else the first that
  // keeps the order. When no way keeps it, the line is taken anyway: ending the cover matters more
  // than an order that the zone itself has already broken in that case.
  const ordered = tries.filter(({ parted }) => keepsOrder(parted, anchors, start));
  const best = cheapest(ordered.filter(({ clears }) => clears)) ?? ordered[0] ?? line;
  return best.parted;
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
const FULL_TURN = 2 * Math.PI;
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
