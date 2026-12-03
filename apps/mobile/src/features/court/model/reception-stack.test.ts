import { FORMATION_SYSTEMS } from "@sacou/volley-rules";
import { describe, expect, test } from "vitest";

import { HALF_COURT_METRES, MAX_DRAWN_SHIFT_METRES } from "../court.data";
import type { CourtEnd } from "./court-geometry";
import { computeCourtLayout } from "./court-layout";
import {
  LANDSCAPE_ENDS,
  LIBERO_SYSTEMS,
  PHASES,
  SETTER_ZONES,
  LONG_NAMES,
  SHORT_NAMES,
  airBetween,
  isRelaxed,
  panelOf,
  piecesOf,
  problemsOf,
  rotationProblemsOf,
  tokensOf,
  wantedOf,
} from "./marker-checks.test.fixture";
import { layoutTeamMarkers, placementFrame, type TeamMarkersInput } from "./team-markers";

/** The emulator of the bug (1080 x 2400 px on its side) and a small phone, in dp, with the bars. */
interface Screen {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly insetTop: number;
  readonly insetBottom: number;
}

const EMULATOR: Screen = {
  name: "emulator",
  width: 914.3,
  height: 411.4,
  insetTop: 24,
  insetBottom: 48,
};
const SMALL_PHONE: Screen = {
  name: "small phone",
  width: 780,
  height: 360,
  insetTop: 24,
  insetBottom: 24,
};
const SCREENS: readonly Screen[] = [
  EMULATOR,
  { ...EMULATOR, name: "emulator without bars", insetTop: 0, insetBottom: 0 },
  SMALL_PHONE,
];

/** Rounding of the pixels, in metres and in pixels. */
const TOUCH = 1e-6;

/**
 * Where a circle could not move farther than 1 m to free a name (Gabriel, question 332): the name
 * keeps the best place it found, over a little of a circle, or two circles touch without the gap.
 * Pinned, so that a regression shows.
 */
const STACKS_AT_THE_NET = ["5x1 z4", "5x1 z6", "6x2 z3", "6x2 z6"] as const;
const ON_BOTH_ENDS = LANDSCAPE_ENDS.flatMap((end) =>
  STACKS_AT_THE_NET.map((stack) => `${end} receiving ${stack}`),
);
const RELAXED_STATES: Readonly<Record<string, readonly string[]>> = {
  emulator: ON_BOTH_ENDS.filter((state) => state !== "left receiving 6x2 z3"),
  "emulator without bars": [],
  "small phone": ON_BOTH_ENDS,
  "long names": ON_BOTH_ENDS,
};

function inputOf(screen: Screen, end: CourtEnd, panel: TeamMarkersInput["panel"]) {
  const layout = computeCourtLayout({
    windowWidth: screen.width,
    windowHeight: screen.height,
    insetTop: screen.insetTop,
    insetBottom: screen.insetBottom,
    insetLeft: 0,
    insetRight: 0,
  });
  return { panel, layout, tokens: tokensOf({ ...screen, insetLeft: 0 }), end };
}

describe("the 5x1 rotation 4 in reception, with the libero on court (R107, emulator)", () => {
  // The names of the screenshots: Azul on the right, Laranja on the left, by zone 1 to 6.
  const CASES = [
    {
      end: "right",
      names: ["Pedrão", "Jú", "Mari", "Léo", "Duda", "Gui"],
      relaxed: [
        "Pedrão: the circle touches the circle of Gui",
        "Pedrão: the name covers the circle of Gui",
        "Mari: the circle touches the circle of Léo",
        "Léo: the name covers the circle of Mari",
      ],
    },
    {
      end: "left",
      names: ["Rafa", "Careca", "Dudu", "Bia", "Ana", "Tati"],
      relaxed: [
        "Dudu: the circle touches the circle of Bia",
        "Bia: the name covers the circle of Dudu",
      ],
    },
  ] as const;

  test.each(CASES)("at the $end end no circle covers another", ({ end, names, relaxed }) => {
    const panel = panelOf({
      names,
      phase: "receiving",
      system: "5x1",
      setterZone: 4,
      hasSetPoint: false,
      withLibero: true,
    });
    const input = inputOf(EMULATOR, end, panel);
    expect(panel.chips.some(({ isLibero }) => isLibero)).toBe(true);
    const problems = [...problemsOf(input), ...rotationProblemsOf(input)];
    expect(problems.filter((problem) => !isRelaxed(problem))).toEqual([]);
    expect(problems.filter(isRelaxed)).toEqual(relaxed);
  });

  test.each(CASES)(
    "at the $end end the L of the setter never covers the middle",
    ({ end, names }) => {
      const panel = panelOf({
        names,
        phase: "receiving",
        system: "5x1",
        setterZone: 4,
        hasSetPoint: false,
        withLibero: true,
      });
      const input = inputOf(EMULATOR, end, panel);
      const drawn = layoutTeamMarkers(input);
      const [setter, middle] = [4, 3].map((zone) => drawn.find((d) => d.chip.zone === zone));
      if (setter === undefined || middle === undefined) throw new Error("missing circle");
      const air = airBetween(
        piecesOf(setter, setter.placed, input.tokens),
        piecesOf(middle, middle.placed, input.tokens),
      );
      expect(air).toBeGreaterThanOrEqual(-TOUCH);
    },
  );
});

interface Sweep {
  readonly problems: readonly string[];
  readonly shifts: readonly number[];
}

/**
 * The states with a relaxed problem (a name on a circle, two circles touching), once each, as
 * "end phase system zone" (with and without the libero alike).
 */
function relaxedStatesOf({ problems }: Sweep, screen: string): readonly string[] {
  const states = problems
    .filter(isRelaxed)
    .map((problem) => (problem.split(":")[0] ?? problem).slice(screen.length + 1))
    .map((state) => state.replace(/ libero=\w+$/, ""));
  return [...new Set(states)].sort();
}

function sweepOf(screen: Screen, names: readonly string[] = SHORT_NAMES): Sweep {
  const runs = LANDSCAPE_ENDS.flatMap((end) =>
    PHASES.flatMap((phase) =>
      FORMATION_SYSTEMS.flatMap((system) =>
        SETTER_ZONES.flatMap((setterZone) =>
          (LIBERO_SYSTEMS.includes(system) ? [false, true] : [false]).map((withLibero) => {
            const panel = panelOf({
              names,
              phase,
              system,
              setterZone,
              hasSetPoint: false,
              withLibero,
            });
            const input = inputOf(screen, end, panel);
            const where = `${screen.name} ${end} ${phase} ${system} z${String(setterZone)} libero=${String(withLibero)}`;
            const side = placementFrame(input).side;
            // The server stands behind the end line and is brought into the zone on purpose.
            const shifts = layoutTeamMarkers(input)
              .filter(({ chip }) => !chip.isServer)
              .map((marker) => {
                const wanted = wantedOf(marker, input, side);
                const pixels = Math.hypot(marker.placed.x - wanted.x, marker.placed.y - wanted.y);
                return (pixels / side) * HALF_COURT_METRES;
              });
            const problems = [...problemsOf(input), ...rotationProblemsOf(input)];
            return { problems: problems.map((problem) => `${where}: ${problem}`), shifts };
          }),
        ),
      ),
    ),
  );
  return {
    problems: runs.flatMap(({ problems }) => problems),
    shifts: runs.flatMap(({ shifts }) => shifts),
  };
}

describe("every formation, rotation, phase and end, with and without the libero", () => {
  test.each(SCREENS)(
    "on the $name no circle covers another, none goes past 1 m and the order holds",
    (screen) => {
      const sweep = sweepOf(screen);
      expect(sweep.problems.filter((problem) => !isRelaxed(problem))).toEqual([]);
      expect(Math.max(...sweep.shifts)).toBeLessThanOrEqual(MAX_DRAWN_SHIFT_METRES + TOUCH);
      expect(relaxedStatesOf(sweep, screen.name)).toEqual(RELAXED_STATES[screen.name]);
    },
  );
});

describe("the same sweep with long names and the libero on court", () => {
  test("on the emulator no circle covers another, none goes past 1 m and the order holds", () => {
    const sweep = sweepOf(EMULATOR, LONG_NAMES);
    expect(sweep.problems.filter((problem) => !isRelaxed(problem))).toEqual([]);
    expect(Math.max(...sweep.shifts)).toBeLessThanOrEqual(MAX_DRAWN_SHIFT_METRES + TOUCH);
    expect(relaxedStatesOf(sweep, EMULATOR.name)).toEqual(RELAXED_STATES["long names"]);
  });
});
