import { getServeAlignment } from "@sacou/match-engine";
import {
  FORMATION_SYSTEMS,
  ROTATION_SLOTS,
  validateOverlap,
  type CourtPoint,
  type FormationPhase,
  type RotationSlot,
} from "@sacou/volley-rules";

import { createScaledTokens, shortSide, type ScaledTokens } from "../../../theme/scale";
import { HALF, LABEL_LINE_HEIGHT_EM } from "../court.data";
import { placeOnHalfCourt, type CourtEnd } from "./court-geometry";
import { ORDER_ROOM } from "./circle-separation";
import { computeCourtLayout, type CourtLayout } from "./court-layout";
import type { PlayerChipModel, TeamPanelModel } from "./court-screen.types";
import type { Rect } from "./marker-placement";
import {
  layoutTeamMarkers,
  markerBadges,
  markerRadius,
  nameFontSize,
  placementFrame,
  type DrawnMarker,
  type TeamMarkersInput,
} from "./team-markers";

export type System = (typeof FORMATION_SYSTEMS)[number];

export const SHORT_NAMES = ["Bia", "Léo", "Ana", "Lia", "Gabi", "Nina"] as const;
export const LONG_NAMES = [
  "Maximiliano",
  "Ana C.",
  "Guilhermina",
  "João P.",
  "Bernardete",
  "Valentina",
] as const;
export const SETTER_ZONES = ROTATION_SLOTS;
export const PHASES: readonly FormationPhase[] = ["serving", "receiving"];
export const LANDSCAPE_ENDS: readonly CourtEnd[] = ["left", "right"];
export const PORTRAIT_ENDS: readonly CourtEnd[] = ["top", "bottom"];
export const EPSILON = 0.01;

export interface Phone {
  readonly width: number;
  readonly height: number;
  readonly insetLeft: number;
}

export const LANDSCAPE_PHONES: readonly Phone[] = [
  { width: 640, height: 360, insetLeft: 0 },
  { width: 844, height: 390, insetLeft: 0 },
  { width: 932, height: 430, insetLeft: 0 },
  { width: 844, height: 390, insetLeft: 48 },
];
export const PORTRAIT_PHONES: readonly Phone[] = [
  { width: 360, height: 640, insetLeft: 0 },
  { width: 390, height: 844, insetLeft: 0 },
  { width: 430, height: 932, insetLeft: 0 },
];

export function layoutOf({ width, height, insetLeft }: Phone): CourtLayout {
  return computeCourtLayout({
    windowWidth: width,
    windowHeight: height,
    insetTop: 0,
    insetBottom: 0,
    insetLeft,
    insetRight: 0,
  });
}

export function tokensOf({ width, height }: Phone): ScaledTokens {
  return createScaledTokens({ windowWidth: shortSide(width, height), fontScale: 1 });
}

export interface PanelOptions {
  readonly names: readonly string[];
  readonly phase: FormationPhase;
  readonly system: System;
  readonly setterZone: (typeof SETTER_ZONES)[number];
  readonly hasSetPoint: boolean;
  /** A libero on court, in place of the middles (only the 5x1 and the 6x2 have one). */
  readonly withLibero?: boolean;
}

/** Where each role is in `lineup` (ADR 0026: S, OH1, MB1, OPP, OH2, MB2). */
const ROLE_INDEX = { middle: 2, secondMiddle: 5 } as const;
/** The score of a team, with and without a set point. */
const SCORE = { setPoint: 24, plain: 18 } as const;

/** The libero of the tests and the middles it replaces (`lineup` indexes, ADR 0028). */
const LIBERO_ID = "m7";
const MIDDLE_BLOCKERS: readonly number[] = [ROLE_INDEX.middle, ROLE_INDEX.secondMiddle];
export const LIBERO_SYSTEMS: readonly System[] = ["5x1", "6x2"];

export function panelOf(options: PanelOptions): TeamPanelModel {
  const { names, phase, system, setterZone, hasSetPoint, withLibero = false } = options;
  const lineup = ["m1", "m2", "m3", "m4", "m5", "m6"];
  const libero = withLibero ? { memberId: LIBERO_ID, replacedIndexes: MIDDLE_BLOCKERS } : null;
  const alignment = getServeAlignment({ libero, lineup, setterZone, system }, phase);
  const chips = ROTATION_SLOTS.map<PlayerChipModel>((zone, index) => {
    const slot = alignment.slots[zone];
    const name = names[index] ?? "";
    return {
      memberId: slot.memberId,
      name,
      displayName: name,
      zone,
      point: slot.point,
      isServer: phase === "serving" && zone === 1,
      isSetter: slot.memberId === alignment.actingSetter,
      isLibero: slot.memberId === LIBERO_ID,
    };
  });
  return {
    side: "a",
    label: "Laranja",
    color: "orange",
    score: hasSetPoint ? SCORE.setPoint : SCORE.plain,
    isServing: phase === "serving",
    rotation: { system, setterZone },
    hasSetPoint,
    serverName: null,
    chips,
  };
}

export const PERCENT = 100;

/** Half-width of the test circles, in pixels. */
export const CIRCLE_REACH = 15;

export function nameHeightOf(tokens: ScaledTokens): number {
  return nameFontSize(tokens) * LABEL_LINE_HEIGHT_EM;
}

export function wantedOf({ chip }: DrawnMarker, { end }: TeamMarkersInput, side: number) {
  const wanted = placeOnHalfCourt(chip.point, end);
  return { x: (wanted.x / PERCENT) * side, y: (wanted.y / PERCENT) * side };
}

export function farFromOthers(first: DrawnMarker, second: DrawnMarker, apart: number): boolean {
  return Math.hypot(first.placed.x - second.placed.x, first.placed.y - second.placed.y) >= apart;
}

/** The radius of the circle with the room of its badges (the ball, the L, the Lí). */
export function reachOf({ chip }: DrawnMarker, tokens: ScaledTokens): number {
  const badge = chip.isServer || chip.isSetter || chip.isLibero;
  return markerRadius(tokens) + (badge ? tokens.court.spacing.badgeOffsetX : 0);
}

export function circleOf(drawn: DrawnMarker, tokens: ScaledTokens): Rect {
  const reach = reachOf(drawn, tokens);
  return {
    left: drawn.placed.x - reach,
    right: drawn.placed.x + reach,
    top: drawn.placed.y - reach,
    bottom: drawn.placed.y + reach,
  };
}

export interface Piece {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

/** The round pieces of a marker standing at `at`: the circle and its badges, as drawn. */
export function piecesOf(
  { chip }: DrawnMarker,
  at: { x: number; y: number },
  tokens: ScaledTokens,
) {
  const parts = [{ dx: 0, dy: 0, radius: markerRadius(tokens) }, ...markerBadges(chip, tokens)];
  return parts.map<Piece>(({ dx, dy, radius }) => ({ x: at.x + dx, y: at.y + dy, radius }));
}

/** The smallest air between any piece of one marker and any piece of the other (negative: covered). */
export function airBetween(first: readonly Piece[], second: readonly Piece[]): number {
  return Math.min(
    ...first.flatMap((a) =>
      second.map((b) => Math.hypot(a.x - b.x, a.y - b.y) - a.radius - b.radius),
    ),
  );
}

export function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.left < b.right - EPSILON &&
    a.right > b.left + EPSILON &&
    a.top < b.bottom - EPSILON &&
    a.bottom > b.top + EPSILON
  );
}

export function within(box: Rect, bounds: Rect): boolean {
  return (
    box.left >= bounds.left - EPSILON &&
    box.right <= bounds.right + EPSILON &&
    box.top >= bounds.top - EPSILON &&
    box.bottom <= bounds.bottom + EPSILON
  );
}

type Check = readonly [boolean, string];

function grownBox(box: Rect, air: number): Rect {
  return {
    left: box.left - air,
    right: box.right + air,
    top: box.top - air,
    bottom: box.bottom + air,
  };
}

function shiftedBox(box: Rect, { x, y }: { x: number; y: number }): Rect {
  return { left: box.left + x, right: box.right + x, top: box.top + y, bottom: box.bottom + y };
}

function failed(checks: readonly Check[]): readonly string[] {
  return checks.filter(([bad]) => bad).map(([, text]) => text);
}

/** A circle away from its point (inside the zone) needs a neighbor close enough to explain it. */
function strayProblems(
  marker: DrawnMarker,
  drawn: readonly DrawnMarker[],
  input: TeamMarkersInput,
) {
  const frame = placementFrame(input);
  const radius = reachOf(marker, input.tokens);
  const at = wantedOf(marker, input, frame.side);
  const wantedBox = {
    left: at.x - radius,
    right: at.x + radius,
    top: at.y - radius,
    bottom: at.y + radius,
  };
  const insideZone =
    within(wantedBox, frame.bounds) &&
    (frame.column === null || !overlaps(wantedBox, frame.column));
  const moved =
    Math.abs(marker.placed.x - at.x) > EPSILON || Math.abs(marker.placed.y - at.y) > EPSILON;
  const wantedPieces = piecesOf(marker, at, input.tokens);
  // A circle moves only with a neighbor (where it stands or where it should) closer than the
  // gap and a line of name: to keep the gap, or to free a name squeezed between them.
  const room = frame.gap * HALF + nameHeightOf(input.tokens);
  const crowded = drawn.some(
    (other) =>
      other !== marker &&
      [wantedOf(other, input, frame.side), other.placed].some(
        (spot) => airBetween(wantedPieces, piecesOf(other, spot, input.tokens)) < room - EPSILON,
      ),
  );
  // Or a name: another name by its point, or its own name, back on its point, over another circle.
  const shift = { x: at.x - marker.placed.x, y: at.y - marker.placed.y };
  const ownNameBack = shiftedBox(marker.placed.name.box, shift);
  const squeezed = drawn.some(
    (other) =>
      other !== marker &&
      (overlaps(other.placed.name.box, grownBox(wantedBox, room)) ||
        overlaps(ownNameBack, grownBox(circleOf(other, input.tokens), room))),
  );
  // Or carried along one axis by a neighbor that passed its line on that axis (keeping the order).
  const carried = (["x", "y"] as const).some((axis) => {
    const other = axis === "x" ? "y" : "x";
    const low = Math.min(at[axis], marker.placed[axis]) - ORDER_ROOM - EPSILON;
    const high = Math.max(at[axis], marker.placed[axis]) + ORDER_ROOM + EPSILON;
    return (
      Math.abs(marker.placed[other] - at[other]) < EPSILON &&
      drawn.some((it) => it !== marker && it.placed[axis] >= low && it.placed[axis] <= high)
    );
  });
  return failed([
    [
      insideZone && moved && !crowded && !squeezed && !carried,
      "the circle is not on the point of the formation",
    ],
  ]);
}

/** The circle and the name of one marker against the zone, the column and its own circle. */
function ownProblems(marker: DrawnMarker, input: TeamMarkersInput): readonly string[] {
  const frame = placementFrame(input);
  const circle = circleOf(marker, input.tokens);
  const { box: name, side, text } = marker.placed.name;
  const covers = (box: Rect) => frame.column !== null && overlaps(box, frame.column);
  const attached =
    side === "below"
      ? Math.abs(name.top - (circle.bottom + frame.gap)) < EPSILON
      : Math.abs(name.bottom - (circle.top - frame.gap)) < EPSILON;
  return failed([
    [!within(circle, frame.bounds), "the circle leaves the zone"],
    [covers(circle), "the circle covers the column"],
    [text === "", "the name is missing"],
    [!within(name, frame.bounds), "the name leaves the zone"],
    [covers(name), "the name covers the column"],
    [
      name.left > marker.placed.x + EPSILON || name.right < marker.placed.x - EPSILON,
      "the name is not across its circle",
    ],
    [!attached, `the name is not right ${side} its circle`],
  ]);
}

/**
 * What a circle may give up so as not to stand more than `MAX_DRAWN_SHIFT_METRES` from its point
 * (Gabriel, question 332): the gap to another circle (they may touch, never cover one another) and
 * a name kept off the other circles. Tests list the states where it happens.
 */
const RELAXED_PROBLEMS = [
  ": the circle touches the circle of ",
  ": the name covers the circle of ",
];

export function isRelaxed(problem: string): boolean {
  return RELAXED_PROBLEMS.some((text) => problem.includes(text));
}

/** The stacks at the net in reception (two circles closer than a circle), the only place for it. */
const STACK_STATES = [
  "receiving 5x1 z4",
  "receiving 5x1 z6",
  "receiving 6x2 z3",
  "receiving 6x2 z6",
] as const;

/** A relaxed problem in a stack at the net: allowed (the sweeps pin exactly where). */
export function isStackException(problem: string): boolean {
  return isRelaxed(problem) && STACK_STATES.some((state) => problem.includes(` ${state} `));
}

/** One marker against a later one: circles apart by the gap, no name over a circle or a name. */
function pairProblems(
  marker: DrawnMarker,
  other: DrawnMarker,
  { tokens, gap }: { tokens: ScaledTokens; gap: number },
): readonly string[] {
  const air = airBetween(
    piecesOf(marker, marker.placed, tokens),
    piecesOf(other, other.placed, tokens),
  );
  const [first, second] = [marker.chip.displayName, other.chip.displayName];
  const [name, otherName] = [marker.placed.name.box, other.placed.name.box];
  return failed([
    [air < -EPSILON, `${first}: the circle covers the circle of ${second}`],
    [
      air >= -EPSILON && air < gap - EPSILON,
      `${first}: the circle touches the circle of ${second}`,
    ],
    [overlaps(name, circleOf(other, tokens)), `${first}: the name covers the circle of ${second}`],
    [
      overlaps(otherName, circleOf(marker, tokens)),
      `${second}: the name covers the circle of ${first}`,
    ],
    [overlaps(name, otherName), `${first}: the name covers the name of ${second}`],
  ]);
}

/** What is wrong with the markers of one team: nothing, when every rule holds. */
export function problemsOf(input: TeamMarkersInput): readonly string[] {
  const drawn = layoutTeamMarkers(input);
  const { gap } = placementFrame(input);
  return drawn.flatMap((marker, index) => [
    ...[...strayProblems(marker, drawn, input), ...ownProblems(marker, input)].map(
      (problem) => `${marker.chip.displayName}: ${problem}`,
    ),
    ...drawn
      .slice(index + 1)
      .flatMap((other) => pairProblems(marker, other, { tokens: input.tokens, gap })),
  ]);
}

/** Back from the screen to the half court of the formation: the inverse of `placeOnHalfCourt`. */
export function courtPointOf(
  { x, y }: { x: number; y: number },
  end: CourtEnd,
  side: number,
): CourtPoint {
  const across = x / side;
  const down = y / side;
  switch (end) {
    case "bottom":
      return { x: across, y: down };
    case "top":
      return { x: 1 - across, y: 1 - down };
    case "left":
      return { x: down, y: 1 - across };
    case "right":
      return { x: 1 - down, y: across };
  }
}

/** The circles as drawn still keep the overlap rule of the rotation: nobody crosses a neighbor. */
export function rotationProblemsOf(input: TeamMarkersInput): readonly string[] {
  const drawn = layoutTeamMarkers(input);
  const side = placementFrame(input).side;
  const positions = Object.fromEntries(
    drawn.map((marker) => [marker.chip.zone, courtPointOf(marker.placed, input.end, side)]),
  ) as Record<RotationSlot, CourtPoint>;
  const phase: FormationPhase = input.panel.isServing ? "serving" : "receiving";
  const check = validateOverlap(positions, { mode: "fivb-2025-28", phase });
  return check.ok ? [] : [`the drawn circles break the rotation: ${JSON.stringify(check.error)}`];
}

export function checkAll(phone: Phone, ends: readonly CourtEnd[]): readonly string[] {
  return ends.flatMap((end) =>
    [SHORT_NAMES, LONG_NAMES].flatMap((list) =>
      PHASES.flatMap((phase) =>
        FORMATION_SYSTEMS.flatMap((system) =>
          SETTER_ZONES.flatMap((setterZone) =>
            [false, true].flatMap((hasSetPoint) => {
              const panel = panelOf({ names: list, phase, system, setterZone, hasSetPoint });
              const input = { panel, layout: layoutOf(phone), tokens: tokensOf(phone), end };
              const where = `${String(phone.width)}+${String(phone.insetLeft)} ${end} ${list[0]} ${phase} ${system} z${String(setterZone)} sp=${String(hasSetPoint)}`;
              return [...problemsOf(input), ...rotationProblemsOf(input)].map(
                (problem) => `${where}: ${problem}`,
              );
            }),
          ),
        ),
      ),
    ),
  );
}
