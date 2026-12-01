const FRAMES_ON_THE_LINE = 2;

/**
 * Length of the attack line of a half court: the side of the square minus the two team-colored
 * frames it runs between, so it touches both from the inside. Never negative.
 */
export function attackLineLength(halfCourtSide: number, frameWidth: number): number {
  return Math.max(0, halfCourtSide - FRAMES_ON_THE_LINE * frameWidth);
}
