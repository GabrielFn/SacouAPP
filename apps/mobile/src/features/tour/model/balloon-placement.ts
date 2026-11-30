import type { TargetRect, WindowSize } from "./tour-steps";

export type BalloonSide = "below" | "above" | "bottom";

export interface BalloonPlacement {
  readonly side: BalloonSide;
  /** The top edge of the balloon, in window coordinates. */
  readonly top: number;
}

export interface PlacementSpace {
  /** The safe area: the balloon never goes under the status bar or the gesture bar. */
  readonly insets: { readonly top: number; readonly bottom: number };
  /** Air between the balloon and the button, and between the balloon and the edge. */
  readonly gap: number;
}

function overlapsTarget(top: number, height: number, rect: TargetRect): boolean {
  return top < rect.y + rect.height && top + height > rect.y;
}

/**
 * Where the balloon goes: below the button when it fits, else above, else glued to the bottom edge of the
 * safe area; if that would cover the button, the side with more room, shifted into the window (E6.13,
 * criterion 9). It never covers the button unless there is no other way.
 */
export function balloonPlacement(
  rect: TargetRect,
  window: WindowSize,
  balloonHeight: number,
  space: PlacementSpace,
): BalloonPlacement {
  const { insets, gap } = space;
  const floor = window.height - insets.bottom - gap;
  const ceiling = insets.top + gap;
  const belowTop = rect.y + rect.height + gap;
  const aboveTop = rect.y - gap - balloonHeight;
  if (belowTop + balloonHeight <= floor) return { side: "below", top: belowTop };
  if (aboveTop >= ceiling) return { side: "above", top: aboveTop };
  const bottomTop = floor - balloonHeight;
  if (!overlapsTarget(bottomTop, balloonHeight, rect)) return { side: "bottom", top: bottomTop };
  const roomBelow = floor - (rect.y + rect.height);
  const roomAbove = rect.y - ceiling;
  return roomBelow >= roomAbove
    ? { side: "below", top: Math.min(belowTop, bottomTop) }
    : { side: "above", top: Math.max(aboveTop, ceiling) };
}
