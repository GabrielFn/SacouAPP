import { keepsOrder, type CircleAnchor, type SeparableCircle } from "./circle-separation";
import { overlapArea } from "./rect-geometry";

import type { Rect } from "./marker-placement.types";

export interface ClearanceRules<T extends SeparableCircle> {
  /** The point of the formation of each circle, in the same order as the circles. */
  readonly anchors: readonly CircleAnchor[];
  /** Puts a moved circle back where it may stand (inside the zone, out of the column). */
  readonly settle: (circle: T) => T;
  /**
   * What a move becomes once the circles are parted again, or `null` when it goes too far (more
   * than a circle may stand from its point). Without it, a move stays as it is.
   */
  readonly finish?: (circles: readonly T[]) => readonly T[] | null;
}

interface Exit {
  readonly dx: number;
  readonly dy: number;
}

/** The four straight ways out of `box` for a circle whose box is `edges`, the shortest first. */
function exitsOf(edges: Rect, box: Rect): readonly Exit[] {
  const exits: readonly Exit[] = [
    { dx: box.left - edges.right, dy: 0 },
    { dx: box.right - edges.left, dy: 0 },
    { dx: 0, dy: box.top - edges.bottom },
    { dx: 0, dy: box.bottom - edges.top },
  ];
  return [...exits].sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
}

/** What moves and what it must leave: the circle at `index` carries `carried` out of `box`. */
export interface Clearance {
  readonly index: number;
  /** A box that goes along with the circle: its own box, or its name. */
  readonly carried: Rect;
  /** The box to leave, the air around it included. */
  readonly box: Rect;
}

function shiftedBy(rect: Rect, dx: number, dy: number): Rect {
  return {
    left: rect.left + dx,
    right: rect.right + dx,
    top: rect.top + dy,
    bottom: rect.bottom + dy,
  };
}

/**
 * The circles with the one at `index` moved straight, carrying `carried`, out of `box` (a name
 * squeezed over a circle) by the shortest way that, once the circle is settled, really clears the
 * box and keeps who is in front, behind, left and right of whom (ADR 0052). `null` when no way does.
 */
export function movedOutOf<T extends SeparableCircle>(
  circles: readonly T[],
  { index, carried, box }: Clearance,
  { anchors, settle }: ClearanceRules<T>,
): readonly T[] | null {
  const circle = circles[index] as T;
  const tries = exitsOf(carried, box).map((exit) =>
    circles.map((other, at) =>
      at === index ? settle({ ...circle, x: circle.x + exit.dx, y: circle.y + exit.dy }) : other,
    ),
  );
  const clears = (tried: readonly T[]) => {
    const now = tried[index] as T;
    return overlapArea(shiftedBy(carried, now.x - circle.x, now.y - circle.y), box) === 0;
  };
  return tries.find((tried) => clears(tried) && keepsOrder(tried, anchors, circles)) ?? null;
}

function shiftOf<T extends SeparableCircle>(before: readonly T[], after: readonly T[]): number {
  return before.reduce((sum, circle, index) => {
    const now = after[index] as T;
    return sum + Math.hypot(now.x - circle.x, now.y - circle.y);
  }, 0);
}

/**
 * Of every way to clear a squeezed name (finished by `rules.finish`), the one that moves the
 * circles the least; `null` if none.
 */
export function cheapestClearing<T extends SeparableCircle>(
  circles: readonly T[],
  clearances: readonly Clearance[],
  rules: ClearanceRules<T>,
): readonly T[] | null {
  const { finish = (moved: readonly T[]) => moved } = rules;
  const moves = clearances.flatMap((clearance) => {
    const moved = movedOutOf(circles, clearance, rules);
    const done = moved === null ? null : finish(moved);
    return done === null ? [] : [done];
  });
  return moves.reduce<readonly T[] | null>(
    (best, move) =>
      best === null || shiftOf(circles, move) < shiftOf(circles, best) ? move : best,
    null,
  );
}
