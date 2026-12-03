import { HALF, HALF_COURT_METRES, MAX_DRAWN_SHIFT_METRES, PERCENT } from "../court.data";
import { placeOnHalfCourt } from "./court-geometry";
import { cheapestClearing } from "./circle-clearance";
import { pulledWithin, steppedBack } from "./circle-reach";
import { separateCircles, type CircleAnchor } from "./circle-separation";
import { byId, lastResort, namesOf } from "./marker-names";
import { circleBox, coveredArea, grown, overlapArea } from "./rect-geometry";

import type {
  MarkerCircle as Circle,
  MarkerSpec,
  NameOption,
  NameSide,
  PlacedMarker,
  PlacedName,
  PlacementFrame,
  Rect,
} from "./marker-placement.types";

export type { MarkerSpec, NameOption, NameSide, PlacedMarker, PlacementFrame, Rect };

function keepInside(center: number, half: number, low: number, high: number): number {
  return high - low < half * HALF
    ? (low + high) / HALF
    : Math.min(high - half, Math.max(low + half, center));
}

/** Moves a circle out of the column by the way that costs the least. */
function leaveColumn(circle: Circle, column: Rect | null): Circle {
  if (column === null || overlapArea(circleBox(circle), column) === 0) {
    return circle;
  }
  const edges = circleBox(circle);
  const exits = [
    { axis: "x", cost: edges.right - column.left, shift: column.left - edges.right },
    { axis: "x", cost: column.right - edges.left, shift: column.right - edges.left },
    { axis: "y", cost: edges.bottom - column.top, shift: column.top - edges.bottom },
    { axis: "y", cost: column.bottom - edges.top, shift: column.bottom - edges.top },
  ] as const;
  const best = exits.reduce((a, b) => (b.cost < a.cost ? b : a));
  return best.axis === "x"
    ? { ...circle, x: circle.x + best.shift }
    : { ...circle, y: circle.y + best.shift };
}

/** The circle on the point of the formation, before anything moves it. */
function wantedCircle(spec: MarkerSpec, frame: PlacementFrame): Circle {
  const place = placeOnHalfCourt(spec.point, frame.end);
  return {
    id: spec.id,
    radius: spec.radius,
    reach: spec.reach,
    parts: [{ dx: 0, dy: 0, radius: spec.radius }, ...spec.badges],
    x: (place.x / PERCENT) * frame.side,
    y: (place.y / PERCENT) * frame.side,
  };
}

/** Brings a circle whole inside the zone and out of the column of the team. */
function settled(circle: Circle, frame: PlacementFrame): Circle {
  const inside = (moved: Circle): Circle => ({
    ...moved,
    x: keepInside(moved.x, moved.reach, frame.bounds.left, frame.bounds.right),
    y: keepInside(moved.y, moved.reach, frame.bounds.top, frame.bounds.bottom),
  });
  return inside(leaveColumn(inside(circle), frame.column));
}

/** The circles of a team on the points of the formation, before anything moves them. */
interface Formation {
  readonly specs: readonly MarkerSpec[];
  readonly wanted: readonly CircleAnchor[];
  readonly frame: PlacementFrame;
  /** The air kept between two markers: the gap of the frame, or none on a screen too small. */
  readonly gap: number;
  /** Where each circle may stand (its point brought into the zone and out of the column). */
  readonly home: readonly Circle[];
  /**
   * Where the shift of each circle is measured from: its point of the formation, or where it is
   * brought in when that point is far outside the zone (the server behind the end line).
   */
  readonly origin: readonly CircleAnchor[];
}

/** Where each shift is measured from, and how far from there a name may push it, in pixels. */
interface Reach {
  readonly origin: readonly CircleAnchor[];
  readonly most: readonly number[];
}

function distance(a: CircleAnchor, b: CircleAnchor): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** `MAX_DRAWN_SHIFT_METRES` on the screen, in pixels (the side of the square is the half court). */
function shiftLimitOf(frame: PlacementFrame): number {
  return (frame.side / HALF_COURT_METRES) * MAX_DRAWN_SHIFT_METRES;
}

function withinReach(circles: readonly Circle[], { origin, most }: Reach): boolean {
  return circles.every(
    (circle, index) => distance(circle, origin[index] as CircleAnchor) <= (most[index] as number),
  );
}

/**
 * Circles that cover one another (badges and the gap included) move apart, keeping the order; one
 * that went past the limit comes back to it, and one that parting moved more than it had to steps
 * back toward where it stood (R107, Gabriel, question 332).
 */
function separated(circles: readonly Circle[], formation: Formation): readonly Circle[] {
  const { wanted, frame, gap, origin } = formation;
  const rules = { anchors: wanted, settle: (circle: Circle) => settled(circle, frame), gap };
  const parted = separateCircles(circles, rules);
  const within = pulledWithin(parted, rules, { origin, limit: shiftLimitOf(frame) });
  return steppedBack(within, rules, circles);
}

/** How finely the gap shrinks when it would take a circle too far: a quarter of it at a time. */
const GAP_STEPS = 4;

interface Start {
  readonly formation: Formation;
  readonly circles: readonly Circle[];
  readonly reach: Reach;
}

/**
 * The stacks parted, each circle at most `MAX_DRAWN_SHIFT_METRES` from its point brought into the
 * zone (Gabriel, question 332; the server, brought in on purpose, counts from there). When the gap
 * would take a circle farther (a small screen), the circles only touch. A circle that must go
 * farther to leave another may (two circles never cover one another), but a name never takes it
 * farther than parting did (R107).
 */
function startOf(spaced: Formation): Start {
  const { home, origin } = spaced;
  const limit = shiftLimitOf(spaced.frame);
  const fits = (circles: readonly Circle[]) =>
    withinReach(circles, { origin, most: origin.map(() => limit) });
  // The full gap first, then less and less of it, down to circles that only touch.
  const tries = Array.from({ length: GAP_STEPS + 1 }, (_, step) => {
    const formation: Formation = { ...spaced, gap: (spaced.gap * (GAP_STEPS - step)) / GAP_STEPS };
    return { formation, circles: separated(home, formation) };
  });
  const { formation, circles } =
    tries.find((tried) => fits(tried.circles)) ?? tries.reduce((_, last) => last);
  const most = circles.map((circle, index) =>
    Math.max(limit, distance(circle, origin[index] as CircleAnchor)),
  );
  return { formation, circles, reach: { origin, most } };
}

/**
 * The circles with one moved out of the name of another player that covers it (squeezed in a
 * stack, R107), and the circles parted again; `null` when no circle under a name can move.
 */
function unsqueezed(
  circles: readonly Circle[],
  names: readonly PlacedName[],
  formation: Formation,
  reach: Reach,
): readonly Circle[] | null {
  const { frame, wanted } = formation;
  const rules = {
    anchors: wanted,
    settle: (c: Circle) => settled(c, frame),
    finish: (moved: readonly Circle[]) => {
      const apart = separated(moved, formation);
      return withinReach(apart, reach) ? apart : null;
    },
  };
  // Either the circle under the name leaves it, or the owner of the name takes it off the circle.
  const clearancesWith = (air: number) =>
    names.flatMap((name, owner) =>
      circles.flatMap((circle, index) =>
        index !== owner && coveredArea(name.box, [circleBox(circle)], air) > 0
          ? [
              { index, carried: circleBox(circle), box: grown(name.box, air) },
              { index: owner, carried: name.box, box: grown(circleBox(circle), air) },
            ]
          : [],
      ),
    );
  // With the air around the name; when that takes a circle too far, a name over a circle at least
  // comes off it and only touches it (Gabriel, question 332).
  return (
    cheapestClearing(circles, clearancesWith(frame.gap), rules) ??
    cheapestClearing(circles, clearancesWith(0), rules)
  );
}

/** Enough rounds for the stacks of a team (two or three circles at the net), and a bound. */
const MAX_UNSQUEEZE_ROUNDS = 40;

interface Arrangement {
  readonly circles: readonly Circle[];
  readonly names: readonly PlacedName[];
}

/** Names placed, and a circle under the name of another moved out of it, until none is covered. */
function arranged(
  circles: readonly Circle[],
  { formation, reach }: { formation: Formation; reach: Reach },
  roundsLeft: number,
): Arrangement {
  const names = namesOf(circles, formation.specs, formation.frame);
  const next = roundsLeft === 0 ? null : unsqueezed(circles, names, formation, reach);
  return next === null
    ? tidied({ circles, names }, formation)
    : arranged(next, { formation, reach }, roundsLeft - 1);
}

function shiftedBox(box: Rect, dx: number, dy: number): Rect {
  return { left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy };
}

/**
 * The circles that the stacks pushed more than they had to (a neighbor carried past a circle that
 * later came back) stepped back toward where they may stand, when that puts no circle under a name
 * and no name over a circle, and the names placed again (R107).
 */
function tidied(arrangement: Arrangement, formation: Formation): Arrangement {
  const { circles, names } = arrangement;
  const { specs, wanted, frame, gap, home } = formation;
  const rules = { anchors: wanted, settle: (circle: Circle) => settled(circle, frame), gap };
  const clearOfNames = (tried: readonly Circle[], index: number) => {
    const [circle, before] = [tried[index], circles[index]] as [Circle, Circle];
    const own = names[index] as PlacedName;
    const ownName = shiftedBox(own.box, circle.x - before.x, circle.y - before.y);
    const otherNames = names.filter((_, at) => at !== index).map(({ box }) => box);
    const otherCircles = tried.filter((_, at) => at !== index).map(circleBox);
    return (
      coveredArea(circleBox(circle), otherNames, frame.gap) === 0 &&
      coveredArea(ownName, otherCircles, frame.gap) === 0 &&
      coveredArea(ownName, otherNames, frame.gap) === 0
    );
  };
  const back = steppedBack(circles, rules, home, clearOfNames);
  return back === circles ? arrangement : { circles: back, names: namesOf(back, specs, frame) };
}

/**
 * Where each marker goes: the circle is on its point (a point outside the zone is brought in, and
 * circles that would cover one another move apart along the line of their points) and the name is
 * attached to it, directly below or directly above, across its circle. Each name takes the longest
 * text that touches no other circle and no other name; the names with the least room choose first.
 * When a stack leaves a name no free place, the circle under it moves out of the way, keeping the
 * order of the formation and at most `MAX_DRAWN_SHIFT_METRES` from its point (R107); when only a
 * longer move would free it, the name keeps the best place it found. No random number: same lineup, same screen.
 */
export function placeMarkers(
  frame: PlacementFrame,
  markers: readonly MarkerSpec[],
): readonly PlacedMarker[] {
  const specs = [...markers].sort(byId);
  const wanted = specs.map((spec) => wantedCircle(spec, frame));
  const home = wanted.map((circle) => settled(circle, frame));
  const origin = wanted.map((point, index) => {
    const brought = home[index] as Circle;
    return distance(point, brought) <= shiftLimitOf(frame) ? point : brought;
  });
  const start = startOf({ specs, wanted, frame, gap: frame.gap, home, origin });
  const { circles, names } = arranged(start.circles, start, MAX_UNSQUEEZE_ROUNDS);
  return specs.map((spec, index) => {
    const circle = circles[index] as Circle;
    return {
      id: spec.id,
      x: circle.x,
      y: circle.y,
      name: names[index] ?? lastResort({ circle, spec }, frame),
    };
  });
}
