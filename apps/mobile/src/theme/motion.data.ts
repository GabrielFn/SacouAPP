// Motion tokens (R108): how much a control shrinks under the finger, and the times and curves of
// the movement. One place, so no screen invents its own number.

/** The scale of a control while the finger is on it: small controls 0.97, cards 0.98. */
export const pressScale = { control: 0.97, card: 0.98 } as const;

/** The fill of a full-width row while the finger is on it (`night` at this alpha). */
export const pressedFillAlpha = 0.06;

/** Milliseconds. */
export const durations = {
  press: 120,
  sheetIn: 300,
  sheetOut: 200,
  setPointHalf: 550,
  liveDotHalf: 700,
} as const;

/** Cubic bezier control points `[x1, y1, x2, y2]`. */
export const curves = {
  easeOut: [0.23, 1, 0.32, 1],
  sheet: [0.32, 0.72, 0, 1],
} as const;
