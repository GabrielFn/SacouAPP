import { describe, expect, test } from "vitest";

import { HALF, MARKER_ZONE_MARGIN } from "../court.data";
import { placeOnHalfCourt } from "./court-geometry";
import type { PlayerChipModel } from "./court-screen.types";
import { placeMarkers, type Rect } from "./marker-placement";
import {
  CIRCLE_REACH,
  EPSILON,
  LANDSCAPE_ENDS,
  LANDSCAPE_PHONES,
  PERCENT,
  PHASES,
  PORTRAIT_ENDS,
  PORTRAIT_PHONES,
  SETTER_ZONES,
  SHORT_NAMES,
  airBetween,
  checkAll,
  farFromOthers,
  layoutOf,
  isStackException,
  overlaps,
  panelOf,
  piecesOf,
  problemsOf,
  reachOf,
  tokensOf,
  type Phone,
} from "./marker-checks.test.fixture";
import { layoutTeamMarkers, placementFrame, squareOrigin, type DrawnMarker } from "./team-markers";

describe("circles and names of every formation in landscape", () => {
  // Only the stacks at the net may keep a name on a circle or two circles touching, so that no
  // circle stands more than 1 m from its point (Gabriel, question 332).
  test.each(LANDSCAPE_PHONES)(
    "the circle is on its point and no name covers anything at $width+$insetLeft",
    (phone) => {
      const problems = checkAll(phone, LANDSCAPE_ENDS);
      expect(problems.filter((problem) => !isStackException(problem))).toEqual([]);
    },
  );
});

describe("circles and names in the portrait fallback", () => {
  // The portrait is a fallback with a column that takes most of the zone: the circles keep every
  // rule, and a name may crowd another name or a circle there.
  test.each(PORTRAIT_PHONES)("the circles keep their rules at $width", (phone) => {
    const problems = checkAll(phone, PORTRAIT_ENDS).filter(
      (text) => !text.includes("the name") && !isStackException(text),
    );
    expect(problems).toEqual([]);
  });
});

describe("where the name goes", () => {
  test("every circle, the server included, has a name under it", () => {
    const phone = LANDSCAPE_PHONES[1] as Phone;
    const panel = panelOf({
      names: SHORT_NAMES,
      phase: "serving",
      system: "5x1",
      setterZone: 1,
      hasSetPoint: false,
    });
    const input = { panel, layout: layoutOf(phone), tokens: tokensOf(phone), end: "left" } as const;
    const drawn = layoutTeamMarkers(input);
    expect(drawn.every(({ placed }) => placed.name.text !== "")).toBe(true);
    const server = drawn.find(({ chip }) => chip.isServer) as DrawnMarker;
    expect(server.placed.name.side).toBe("below");
  });
});

describe("a team with a libero (seven circles and the badge)", () => {
  test.each(LANDSCAPE_PHONES)("nothing is covered at $width x $height", (phone) => {
    const base = panelOf({
      names: SHORT_NAMES,
      phase: "receiving",
      system: "5x1",
      setterZone: 1,
      hasSetPoint: false,
    });
    const reference = base.chips[4] as PlayerChipModel;
    const libero: PlayerChipModel = {
      ...reference,
      memberId: "m7",
      name: "Duda",
      displayName: "Duda",
      point: { x: 0.5, y: 0.92 },
      isLibero: true,
      isSetter: false,
    };
    const panel = { ...base, chips: [...base.chips, libero] };
    expect(panel.chips).toHaveLength(7);
    for (const end of LANDSCAPE_ENDS) {
      const input = { panel, layout: layoutOf(phone), tokens: tokensOf(phone), end };
      expect(problemsOf(input)).toEqual([]);
    }
  });
});

describe("the 5x1 stack at the net in rotation 4 (R107)", () => {
  test.each(LANDSCAPE_ENDS)(
    "the setter and the middle never cover each other at the %s end",
    (end) => {
      const phone = LANDSCAPE_PHONES[1] as Phone;
      const panel = panelOf({
        names: SHORT_NAMES,
        phase: "receiving",
        system: "5x1",
        setterZone: 4,
        hasSetPoint: false,
      });
      const tokens = tokensOf(phone);
      const drawn = layoutTeamMarkers({ panel, layout: layoutOf(phone), tokens, end });
      const inZone = (zone: number) => drawn.find(({ chip }) => chip.zone === zone) as DrawnMarker;
      const [setter, middle] = [inZone(4), inZone(3)];
      const air = airBetween(
        piecesOf(setter, setter.placed, tokens),
        piecesOf(middle, middle.placed, tokens),
      );
      expect(air).toBeGreaterThanOrEqual(-EPSILON);
    },
  );
});

describe("the server stays whole inside the zone", () => {
  test.each(LANDSCAPE_PHONES)("with the margin kept at $width x $height", (phone) => {
    for (const end of LANDSCAPE_ENDS) {
      for (const hasSetPoint of [false, true]) {
        const panel = panelOf({
          names: SHORT_NAMES,
          phase: "serving",
          system: "5x1",
          setterZone: 1,
          hasSetPoint,
        });
        const input = { panel, layout: layoutOf(phone), tokens: tokensOf(phone), end } as const;
        const server = layoutTeamMarkers(input).find(({ chip }) => chip.isServer) as DrawnMarker;
        const zone = placementFrame(input).bounds;
        const reach = reachOf(server, input.tokens);
        expect(server.placed.y - reach).toBeGreaterThanOrEqual(zone.top - EPSILON);
        expect(server.placed.y + reach).toBeLessThanOrEqual(zone.bottom + EPSILON);
        expect(server.placed.x - reach).toBeGreaterThanOrEqual(zone.left - EPSILON);
        expect(server.placed.x + reach).toBeLessThanOrEqual(zone.right + EPSILON);
      }
    }
  });

  test("the zone bounds keep a margin from the edges of the zone", () => {
    const phone = LANDSCAPE_PHONES[1] as Phone;
    const layout = layoutOf(phone);
    const panel = panelOf({
      names: SHORT_NAMES,
      phase: "serving",
      system: "5x1",
      setterZone: 1,
      hasSetPoint: false,
    });
    const frame = placementFrame({ panel, layout, tokens: tokensOf(phone), end: "left" });
    const origin = squareOrigin(layout, "left");
    expect(frame.bounds.top).toBeCloseTo(-origin.y + MARKER_ZONE_MARGIN, 3);
    expect(frame.bounds.bottom).toBeCloseTo(layout.zoneHeight - origin.y - MARKER_ZONE_MARGIN, 3);
  });
});

describe("long names on a large landscape screen", () => {
  const BIG_PHONE: Phone = { width: 2340, height: 1080, insetLeft: 0 };
  const MIN_READABLE = 9;
  const FIRST_NAMES = ["Bernardete", "Valentina", "Wellington", "Christopher", "Ana", "Joaquim"];
  const long = (suffix: string) => FIRST_NAMES.map((first) => `${first} ${suffix}`);

  const ROTATIONS = PHASES.flatMap((phase) =>
    SETTER_ZONES.map((setterZone) => ({ phase, setterZone })),
  );

  test.each(ROTATIONS)(
    "5x1 $phase z$setterZone: names whole or 'First I.', attached, nothing covered",
    ({ phase, setterZone }) => {
      const readable: boolean[] = [];
      const problems: string[] = [];
      for (const [end, suffix] of [
        ["left", "Ca."],
        ["right", "P."],
      ] as const) {
        const names = long(suffix);
        const panel = panelOf({ names, phase, system: "5x1", setterZone, hasSetPoint: false });
        const input = { panel, layout: layoutOf(BIG_PHONE), tokens: tokensOf(BIG_PHONE), end };
        problems.push(...problemsOf(input).map((problem) => `${end}: ${problem}`));
        layoutTeamMarkers(input).forEach(({ chip, placed }) => {
          const text = placed.name.text;
          readable.push(text === chip.displayName || /^\p{L}+ \p{L}\.$/u.test(text));
          expect(text).not.toMatch(/^\p{L}{1,2}…/u);
        });
      }
      expect(problems).toEqual([]);
      expect(readable).toHaveLength(12);
      expect(readable.filter(Boolean).length).toBeGreaterThanOrEqual(MIN_READABLE);
    },
  );
});

describe("two circles on nearly the same point (R107)", () => {
  test("move apart along the line of their points until the gap is between them", () => {
    const frame = {
      end: "left",
      side: 300,
      bounds: { left: 0, top: 0, right: 300, bottom: 300 },
      column: null,
      gap: 4,
    } as const;
    const spec = (id: string, x: number) => ({
      id,
      point: { x, y: 0.5 },
      radius: CIRCLE_REACH,
      reach: CIRCLE_REACH,
      badges: [],
      names: [{ text: id, width: 60 }],
      nameHeight: 16,
    });
    const [first, second] = placeMarkers(frame, [spec("one", 0.5), spec("two", 0.52)]);
    const wanted = (x: number) => placeOnHalfCourt({ x, y: 0.5 }, "left");
    const middle = ((wanted(0.5).y + wanted(0.52).y) / HALF / PERCENT) * frame.side;
    const touching = CIRCLE_REACH * HALF + frame.gap;
    expect(first?.x).toBeCloseTo((wanted(0.5).x / PERCENT) * frame.side, 6);
    expect(second?.x).toBeCloseTo((wanted(0.52).x / PERCENT) * frame.side, 6);
    expect(first?.y).toBeCloseTo(middle - touching / HALF, 3);
    expect(second?.y).toBeCloseTo(middle + touching / HALF, 3);
    expect(overlaps(first?.name.box as Rect, second?.name.box as Rect)).toBe(false);
  });
});
