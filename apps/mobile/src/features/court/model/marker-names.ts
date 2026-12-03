import { HALF } from "../court.data";
import { pickCompatible } from "./name-search";
import { circleBox, collides, coveredArea, overlapArea, within } from "./rect-geometry";

import type {
  MarkerCircle as Circle,
  MarkerSpec,
  NameOption,
  NameSide,
  PlacedName,
  PlacementFrame,
  Rect,
} from "./marker-placement.types";

/** How the name sits across its circle: centered, or reaching out to one side from its edge. */
type Alignment = "center" | "start" | "end";

const SIDES: readonly NameSide[] = ["below", "above"];
const ALIGNMENTS: readonly Alignment[] = ["center", "start", "end"];

interface Slot {
  readonly side: NameSide;
  readonly alignment: Alignment;
}

const SLOTS: readonly Slot[] = SIDES.flatMap((side) =>
  ALIGNMENTS.map((alignment) => ({ side, alignment })),
);

export interface Row {
  readonly circle: Circle;
  readonly spec: MarkerSpec;
}

function nameRows(circle: Circle, side: NameSide, height: number, gap: number) {
  return side === "below"
    ? { top: circle.y + circle.reach + gap, bottom: circle.y + circle.reach + gap + height }
    : { top: circle.y - circle.reach - gap - height, bottom: circle.y - circle.reach - gap };
}

function startOf(circle: Circle, width: number, alignment: Alignment): number {
  if (alignment === "start") return circle.x - circle.radius;
  if (alignment === "end") return circle.x + circle.radius - width;
  return circle.x - width / HALF;
}

/** The name in a slot, pushed back inside the zone at most. */
function nameBox(row: Row, width: number, slot: Slot, frame: PlacementFrame): Rect {
  const { left: low, right: high } = frame.bounds;
  const start = Math.min(high - width, Math.max(low, startOf(row.circle, width, slot.alignment)));
  return {
    left: start,
    right: start + width,
    ...nameRows(row.circle, slot.side, row.spec.nameHeight, frame.gap),
  };
}

/** What a name must not touch: every other circle of the team, badges included. */
function obstaclesOf(row: Row, rows: readonly Row[]): readonly Rect[] {
  return rows
    .filter(({ circle }) => circle.id !== row.circle.id)
    .map(({ circle }) => circleBox(circle));
}

/** A name may stand there: inside the zone, out of the column and across its own circle. */
function fitsZone(box: Rect, row: Row, frame: PlacementFrame): boolean {
  return (
    within(box, frame.bounds) &&
    box.left <= row.circle.x &&
    box.right >= row.circle.x &&
    (frame.column === null || overlapArea(box, frame.column) === 0)
  );
}

const NO_NAME: NameOption = { text: "", width: 0 };

function optionsOf(row: Row): readonly NameOption[] {
  return row.spec.names.length > 0 ? row.spec.names : [NO_NAME];
}

/** When nothing is free: the shortest name, centered below its circle, or above it at the bottom. */
export function lastResort(row: Row, frame: PlacementFrame): PlacedName {
  const option = optionsOf(row).at(-1) ?? NO_NAME;
  const below = nameBox(row, option.width, SLOTS[0] as Slot, frame);
  const side: NameSide = below.bottom <= frame.bounds.bottom ? "below" : "above";
  const slot: Slot = { side, alignment: "center" };
  return { text: option.text, side, box: nameBox(row, option.width, slot, frame) };
}

/**
 * Every free way to write and put the name among the circles alone, best first: the longest text,
 * below its circle before above it (a name flips to the other side before it is shortened),
 * centered before reaching out from an edge of its circle.
 */
function candidatesOf(
  row: Row,
  rows: readonly Row[],
  frame: PlacementFrame,
): readonly PlacedName[] {
  const obstacles = obstaclesOf(row, rows);
  const named = (option: NameOption) =>
    SLOTS.map((slot) => ({
      text: option.text,
      side: slot.side,
      box: nameBox(row, option.width, slot, frame),
    })).filter(({ box }) => fitsZone(box, row, frame));
  const clearOfCircles = (air: number) =>
    optionsOf(row).flatMap((option) =>
      named(option).filter(({ box }) => coveredArea(box, obstacles, air) === 0),
    );
  const free = clearOfCircles(frame.gap);
  // Without the air around the other circles, when a circle may not move farther to free the name
  // (R107, Gabriel, question 332): the name touches a circle but stays off it.
  const tight = clearOfCircles(0).filter(({ box }) => coveredArea(box, obstacles, frame.gap) > 0);
  // Squeezed between circles, when no other way is left: the shortest name, over as little of
  // them as it can (a name over a circle reads better than two names over each other).
  const area = (name: PlacedName) => coveredArea(name.box, obstacles, 0);
  const squeezed = named(optionsOf(row).at(-1) ?? NO_NAME)
    .filter((name) => area(name) > 0)
    .sort((a, b) => area(a) - area(b));
  return [...free, ...tight, ...squeezed];
}

function clearOf(name: PlacedName, placed: readonly PlacedName[], gap: number): boolean {
  return placed.every((other) => !collides(name.box, other.box, gap));
}

interface Choice {
  readonly row: Row;
  readonly candidates: readonly PlacedName[];
}

/** Without a full solution: each marker in turn takes its first candidate still free. */
function greedy(choices: readonly Choice[], frame: PlacementFrame): readonly PlacedName[] {
  return choices.reduce<readonly PlacedName[]>(
    (placed, { row, candidates }) => [
      ...placed,
      candidates.find((name) => clearOf(name, placed, frame.gap)) ?? lastResort(row, frame),
    ],
    [],
  );
}

export function byId(a: { readonly id: string }, b: { readonly id: string }): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** The whole name with the fewest free ways first, then the one with the fewest ways at all. */
function byRoom(a: Choice, b: Choice): number {
  const whole = (choice: Choice) =>
    choice.candidates.filter(({ text }) => text === optionsOf(choice.row)[0]?.text).length;
  return (
    whole(a) - whole(b) ||
    a.candidates.length - b.candidates.length ||
    a.row.circle.y - b.row.circle.y ||
    a.row.circle.x - b.row.circle.x ||
    byId(a.row.spec, b.row.spec)
  );
}
/** The names of the circles where they stand: the ones with the least room choose first. */
export function namesOf(
  circles: readonly Circle[],
  specs: readonly MarkerSpec[],
  frame: PlacementFrame,
): readonly PlacedName[] {
  const rows = specs.map<Row>((spec, index) => ({ circle: circles[index] as Circle, spec }));
  const choices = rows
    .map<Choice>((row) => ({ row, candidates: candidatesOf(row, rows, frame) }))
    .sort(byRoom);
  const found =
    pickCompatible(
      choices.map(({ candidates }) => candidates),
      (a, b) => collides(a.box, b.box, frame.gap),
    ) ?? greedy(choices, frame);
  const names = new Map(choices.map(({ row }, index) => [row.spec.id, found[index]]));
  return rows.map((row) => names.get(row.spec.id) ?? lastResort(row, frame));
}
