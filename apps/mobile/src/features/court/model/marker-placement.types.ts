import type { CourtPoint } from "@sacou/volley-rules";

import type { CirclePart } from "./circle-separation";
import type { CourtEnd } from "./court-geometry";

/** A rectangle in pixels; the origin is the top left corner of the half court square. */
export interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** One way to write a name, with the width it takes. */
export interface NameOption {
  readonly text: string;
  readonly width: number;
}

/** What a marker needs to be placed: the point of the formation, its circle and the sizes of its name. */
export interface MarkerSpec {
  readonly id: string;
  readonly point: CourtPoint;
  /** The radius of the circle itself. */
  readonly radius: number;
  /** The radius with the room of the badges that stick out of it. */
  readonly reach: number;
  /** The badges that stick out of the circle, as round pieces from its center (none without a role). */
  readonly badges: readonly CirclePart[];
  /** The name from the whole one to the shortest; the first one that finds room is drawn. */
  readonly names: readonly NameOption[];
  readonly nameHeight: number;
}

/** The name stands directly below its circle, or directly above it when there is no room below. */
export type NameSide = "below" | "above";

/** A name placed by its circle: the text drawn, the side and its box. */
export interface PlacedName {
  readonly text: string;
  readonly side: NameSide;
  readonly box: Rect;
}

export interface PlacedMarker {
  readonly id: string;
  /** The center of the circle, in pixels from the top left corner of the square: the point of the formation. */
  readonly x: number;
  readonly y: number;
  readonly name: PlacedName;
}

export interface PlacementFrame {
  readonly end: CourtEnd;
  /** The side of the square, in pixels. */
  readonly side: number;
  /** A circle and a name stay inside this (the zone, ending at the net). */
  readonly bounds: Rect;
  /** Nothing covers this (the column of the team), or `null`. */
  readonly column: Rect | null;
  /** The air kept between a name and what is around it. */
  readonly gap: number;
}

/** A circle of a team where it stands, with the room of its badges. */
export interface MarkerCircle {
  readonly id: string;
  readonly radius: number;
  readonly x: number;
  readonly y: number;
  readonly reach: number;
  /** The circle itself and its badges, for telling whether two markers cover one another. */
  readonly parts: readonly CirclePart[];
}
