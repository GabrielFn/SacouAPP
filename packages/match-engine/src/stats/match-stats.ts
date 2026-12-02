import { ROTATION_SLOTS, type SetterZone } from "@sacou/volley-rules";

import { resolvePointAttributions } from "../attributions/resolve.js";
import type { PointAttribution } from "../attributions/types.js";
import type { CourtSessionTimeline } from "../corrections/types.js";
import type { TimelineEntry } from "../event-log/types.js";
import { POINT_SCORED_EVENT_TYPE, TEAM_SIDES } from "../score/constants.data.js";
import { onCourtInTheRally } from "../score/on-court.js";
import { parsePointScoredPayload } from "../score/parse-payloads.js";
import { getCurrentServingPlayer } from "../score/rotation-rules.js";
import type {
  CourtSessionState,
  FinishedMatch,
  MemberId,
  PointKind,
  TeamSide,
} from "../score/types.js";
import { bySide } from "./match-results.js";
import type {
  BySide,
  MatchStats,
  MatchStatsOptions,
  MemberMatchStats,
  PointsByKind,
  RallyTally,
  RotationTally,
  SetStats,
  TeamMatchStats,
  TeamPointsByKind,
} from "./types.js";

type Entry = TimelineEntry<CourtSessionState>;

/**
 * An active rally of the match, read from the state right **before** its point: the set, the team
 * that served and its server, the rotation and the court of that moment (rule 2 of the statistics).
 */
interface MatchRally {
  readonly setNumber: number;
  readonly team: TeamSide;
  readonly servingTeam: TeamSide;
  readonly server: MemberId | null;
  readonly setterZones: BySide<SetterZone | null>;
  readonly onCourt: BySide<readonly MemberId[]>;
}

interface Run {
  readonly longest: number;
  readonly current: number;
}

const NO_RUN: Run = { longest: 0, current: 0 };

function rallyOf(
  matchId: string,
  before: Entry | undefined,
  { event }: Entry,
): readonly MatchRally[] {
  if (event.type !== POINT_SCORED_EVENT_TYPE) {
    return [];
  }
  const parsed = parsePointScoredPayload(event.payload);
  const match = before?.state.currentMatch ?? null;
  const set = match?.currentSet ?? null;
  if (!parsed.ok || match === null || set === null || match.matchId !== matchId) {
    return [];
  }
  return [
    {
      setNumber: set.setNumber,
      team: parsed.value.team,
      servingTeam: set.servingTeam,
      server: getCurrentServingPlayer(match),
      setterZones: bySide((side) => match.rotations[side]?.setterZone ?? null),
      onCourt: bySide((side) => onCourtInTheRally(match, set.servingTeam, side)),
    },
  ];
}

function tallyOf(rallies: readonly MatchRally[], side: TeamSide): RallyTally {
  return { rallies: rallies.length, won: rallies.filter(({ team }) => team === side).length };
}

/** The sets with an active rally, in order: a set ended by hand before any rally is not here. */
function setsOf(rallies: readonly MatchRally[]): readonly SetStats[] {
  const setNumbers = [...new Set(rallies.map(({ setNumber }) => setNumber))];
  return setNumbers.map((setNumber) => {
    const winners = rallies
      .filter((rally) => rally.setNumber === setNumber)
      .map(({ team }) => team);
    return {
      pointsA: winners.filter((team) => team === "a").length,
      pointsB: winners.filter((team) => team === "b").length,
      rallies: winners,
    };
  });
}

/** The most points in a row of `side` inside one set: a new set starts the count again. */
function longestRunOf(sets: readonly SetStats[], side: TeamSide): number {
  const runOf = (winners: readonly TeamSide[]): number =>
    winners.reduce<Run>((run, team) => {
      const current = team === side ? run.current + 1 : 0;
      return { longest: Math.max(run.longest, current), current };
    }, NO_RUN).longest;
  return Math.max(0, ...sets.map(({ rallies }) => runOf(rallies)));
}

/** One line per rotation the team played a rally in, by ascending zone; `null` with it off. */
function rotationsOf(
  rallies: readonly MatchRally[],
  side: TeamSide,
  rotationOn: boolean,
): readonly RotationTally[] | null {
  if (!rotationOn) {
    return null;
  }
  return ROTATION_SLOTS.flatMap((index) => {
    const tally = tallyOf(
      rallies.filter(({ setterZones }) => setterZones[side] === index),
      side,
    );
    return tally.rallies === 0 ? [] : [{ index, ...tally }];
  });
}

function countOf(attributions: readonly PointAttribution[], kind: PointKind): number {
  return attributions.filter((attribution) => attribution.kind === kind).length;
}

function creditedOf(attributions: readonly PointAttribution[]): PointsByKind {
  return {
    attack: countOf(attributions, "attack"),
    block: countOf(attributions, "block"),
    ace: countOf(attributions, "ace"),
    other: countOf(attributions, "other"),
  };
}

/** An error of the opponent counts for the team that scored, and credits nobody (ADR 0031). */
function teamPointsByKindOf(
  attributions: readonly PointAttribution[],
  side: TeamSide,
  points: number,
): TeamPointsByKind {
  const ofSide = attributions.filter(({ team }) => team === side);
  return {
    ...creditedOf(ofSide),
    opponentError: countOf(ofSide, "opponent-error"),
    unattributed: points - ofSide.length,
  };
}

function teamOf(
  side: TeamSide,
  rallies: readonly MatchRally[],
  sets: readonly SetStats[],
  attributions: readonly PointAttribution[],
  { rotationOn, individualPoints }: { rotationOn: boolean; individualPoints: boolean },
): TeamMatchStats {
  const points = rallies.filter(({ team }) => team === side).length;
  return {
    points,
    longestRun: longestRunOf(sets, side),
    serve: tallyOf(
      rallies.filter(({ servingTeam }) => servingTeam === side),
      side,
    ),
    reception: tallyOf(
      rallies.filter(({ servingTeam }) => servingTeam !== side),
      side,
    ),
    rotations: rotationsOf(rallies, side, rotationOn),
    pointsByKind: individualPoints ? teamPointsByKindOf(attributions, side, points) : null,
  };
}

function memberOf(
  memberId: MemberId,
  side: TeamSide,
  rallies: readonly MatchRally[],
  attributions: readonly PointAttribution[],
  { rotationOn, individualPoints }: { rotationOn: boolean; individualPoints: boolean },
): MemberMatchStats {
  const onCourt = tallyOf(
    rallies.filter((rally) => rally.onCourt[side].includes(memberId)),
    side,
  );
  const served = tallyOf(
    rallies.filter(({ server }) => server === memberId),
    side,
  );
  return {
    memberId,
    side,
    onCourt: onCourt.rallies > 0,
    plusMinus: onCourt.won - (onCourt.rallies - onCourt.won),
    serves: rotationOn ? served.rallies : null,
    servePointsWon: rotationOn ? served.won : null,
    pointsByKind: individualPoints
      ? creditedOf(attributions.filter(({ author }) => author === memberId))
      : null,
  };
}

function statsOf(
  finished: FinishedMatch,
  rallies: readonly MatchRally[],
  attributions: readonly PointAttribution[],
  { individualPoints }: MatchStatsOptions,
): MatchStats {
  const sets = setsOf(rallies);
  const optionsOf = (side: TeamSide) => ({
    rotationOn: finished.rotations[side] !== null,
    individualPoints,
  });
  return {
    matchId: finished.matchId,
    winner: finished.winner,
    sets,
    teams: bySide((side) => teamOf(side, rallies, sets, attributions, optionsOf(side))),
    members: TEAM_SIDES.flatMap((side) =>
      finished.teams[side].memberIds.map((memberId) =>
        memberOf(memberId, side, rallies, attributions, optionsOf(side)),
      ),
    ),
  };
}

/**
 * The general data of a finished match (R105 S2): the sets rally by rally, the longest run, the serve
 * and the reception of each team with the team that served right before each point, the rotations,
 * where the points came from and the line of each member. Only active rallies count (a reverted point
 * is not on the timeline) and only the last valid attribution of each point (ADR 0031). `null` for an
 * open match or a `matchId` that is not of this court session: an open match has no statistics.
 */
export function getMatchStats(
  timeline: CourtSessionTimeline,
  matchId: string,
  options: MatchStatsOptions,
): MatchStats | null {
  const { entries } = timeline;
  const finished = entries.at(-1)?.state.finishedMatches.find((match) => match.matchId === matchId);
  if (finished === undefined) {
    return null;
  }
  const rallies = entries.flatMap((entry, index) => rallyOf(matchId, entries[index - 1], entry));
  const attributions = resolvePointAttributions(timeline).filter(
    (attribution) => attribution.matchId === matchId,
  );
  return statsOf(finished, rallies, attributions, options);
}
