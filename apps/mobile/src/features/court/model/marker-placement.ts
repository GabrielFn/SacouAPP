import { HALF, PERCENT } from "../court.data";
import { placeOnHalfCourt } from "./court-geometry";
import { cheapestClearing } from "./circle-clearance";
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
}

/** Circles that cover one another (badges and the gap included) move apart, keeping the order (R107). */
function separated(circles: readonly Circle[], { wanted, frame }: Formation): readonly Circle[] {
  return separateCircles(circles, {
    anchors: wanted,
    settle: (circle) => settled(circle, frame),
    gap: frame.gap,
  });
}

/**
 * The circles with one moved out of the name of another player that covers it (squeezed in a
 * stack, R107), and the circles parted again; `null` when no circle under a name can move.
 */
function unsqueezed(
  circles: readonly Circle[],
  names: readonly PlacedName[],
  formation: Formation,
): readonly Circle[] | null {
  const { frame, wanted } = formation;
  const rules = { anchors: wanted, settle: (c: Circle) => settled(c, frame) };
  // Either the circle under the name leaves it, or the owner of the name takes it off the circle.
  const clearances = names.flatMap((name, owner) =>
    circles.flatMap((circle, index) =>
      index !== owner && coveredArea(name.box, [circleBox(circle)], frame.gap) > 0
        ? [
            { index, carried: circleBox(circle), box: grown(name.box, frame.gap) },
            { index: owner, carried: name.box, box: grown(circleBox(circle), frame.gap) },
          ]
        : [],
    ),
  );
  const moved = cheapestClearing(circles, clearances, rules);
  return moved === null ? null : separated(moved, formation);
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
  formation: Formation,
  roundsLeft: number,
): Arrangement {
  const names = namesOf(circles, formation.specs, formation.frame);
  const next = roundsLeft === 0 ? null : unsqueezed(circles, names, formation);
  return next === null ? { circles, names } : arranged(next, formation, roundsLeft - 1);
}

/**
 * Where each marker goes: the circle is on its point (a point outside the zone is brought in, and
 * circles that would cover one another move apart along the line of their points) and the name is
 * attached to it, directly below or directly above, across its circle. Each name takes the longest
 * text that touches no other circle and no other name; the names with the least room choose first.
 * When a stack leaves a name no free place, the circle under it moves out of the way, keeping the
 * order of the formation (R107). No random number: same lineup, same screen.
 */
export function placeMarkers(
  frame: PlacementFrame,
  markers: readonly MarkerSpec[],
): readonly PlacedMarker[] {
  const specs = [...markers].sort(byId);
  const wanted = specs.map((spec) => wantedCircle(spec, frame));
  const formation: Formation = { specs, wanted, frame };
  const start = separated(
    wanted.map((circle) => settled(circle, frame)),
    formation,
  );
  const { circles, names } = arranged(start, formation, MAX_UNSQUEEZE_ROUNDS);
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
