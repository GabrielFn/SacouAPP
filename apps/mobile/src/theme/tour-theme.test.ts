import { describe, expect, test } from "vitest";

import { contrastRatio } from "./contrast";
import { createScaledTokens } from "./scale";
import { themes } from "./themes";
import { accessibilityFloors } from "./tokens.data";
import { tourBalloonWidthRatio, tourScrimAlpha } from "./tour-tokens.data";

const AA_TEXT = 4.5;
const WINDOW_WIDTHS = [320, 390, 430];

describe("tour tokens", () => {
  test("the text of the balloon reaches AA on its surface", () => {
    const { text, textMuted, surface } = themes.app;
    for (const color of [text, textMuted]) {
      const result = contrastRatio(color, surface);
      expect(result.ok && result.value).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  test("the veil is the night at 62% in every theme, the same as the scrim of the sheets", () => {
    expect(tourScrimAlpha).toBe(0.62);
    for (const theme of Object.values(themes)) expect(theme.tourScrim).toContain("0.62");
  });

  test("the balloon takes 86% of the window, never a pixel count", () => {
    expect(tourBalloonWidthRatio).toBe(0.86);
    for (const width of WINDOW_WIDTHS) expect(width * tourBalloonWidthRatio).toBeLessThan(width);
  });

  test.each(WINDOW_WIDTHS)("the buttons of the balloon keep the touch floor at %i dp", (width) => {
    const { sizes } = createScaledTokens({ windowWidth: width, fontScale: 1 });
    expect(sizes.primaryButton).toBeGreaterThanOrEqual(accessibilityFloors.touchTarget);
  });
});
