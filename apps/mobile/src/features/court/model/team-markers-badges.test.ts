import { describe, expect, test } from "vitest";

import { strings } from "../../../strings/pt-BR";
import { LANDSCAPE_PHONES, tokensOf } from "./marker-checks.test.fixture";
import type { PlayerChipModel } from "./court-screen.types";
import { markerBadges, markerRadius, textWidthInEm } from "./team-markers";

const [PHONE] = LANDSCAPE_PHONES;
const HALF = 2;
const PRECISION = 6;

function chipOf(role: "server" | "setter" | "libero"): PlayerChipModel {
  return {
    zone: 1,
    name: "Ana",
    isServer: role === "server",
    isSetter: role === "setter",
    isLibero: role === "libero",
  } as unknown as PlayerChipModel;
}

/**
 * `PlayerMarker` puts each badge with `right: -badgeOffsetX` and `top` or `bottom: -badgeOffsetX`
 * inside the box of the circle, so the outer edges stand `markerRadius + badgeOffsetX` from its
 * center; these tests pin that from the drawing, not from `markerBadges`.
 */
describe("markerBadges outer extent, from the formulas PlayerMarker draws with", () => {
  if (PHONE === undefined) throw new Error("no phone");
  const tokens = tokensOf(PHONE);
  const { sizes, spacing, fontSizes } = tokens.court;
  const reach = markerRadius(tokens) + spacing.badgeOffsetX;

  test("the ball of the server sticks out at the bottom right corner", () => {
    const [ball, ...rest] = markerBadges(chipOf("server"), tokens);
    if (ball === undefined) throw new Error("no ball");
    expect(rest).toEqual([]);
    expect(ball.radius).toBeCloseTo(sizes.ballIcon / HALF, PRECISION);
    expect(ball.dx + ball.radius).toBeCloseTo(reach, PRECISION);
    expect(ball.dy + ball.radius).toBeCloseTo(reach, PRECISION);
  });

  test("the L of the setter sticks out at the top right corner", () => {
    const [badge, ...rest] = markerBadges(chipOf("setter"), tokens);
    if (badge === undefined) throw new Error("no badge");
    expect(rest).toEqual([]);
    expect(badge.radius).toBeCloseTo(sizes.badge / HALF, PRECISION);
    expect(badge.dx + badge.radius).toBeCloseTo(reach, PRECISION);
    expect(-badge.dy + badge.radius).toBeCloseTo(reach, PRECISION);
  });

  test("the pill of the libero ends at the same corner and is as wide as its text, padding and border", () => {
    const parts = markerBadges(chipOf("libero"), tokens);
    const right = parts[0];
    const left = parts[parts.length - 1];
    if (right === undefined || left === undefined) throw new Error("no pill");
    const text = textWidthInEm(strings.court.zone.liberoBadge) * fontSizes.badge;
    const width = Math.max(
      sizes.badge,
      text + spacing.badgeOffsetX + tokens.borderWidths.thick * HALF,
    );
    expect(right.dx + right.radius).toBeCloseTo(reach, PRECISION);
    expect(-right.dy + right.radius).toBeCloseTo(reach, PRECISION);
    expect(left.dx - left.radius).toBeCloseTo(reach - width, PRECISION);
    expect(-left.dy + left.radius).toBeCloseTo(reach, PRECISION);
  });
});
