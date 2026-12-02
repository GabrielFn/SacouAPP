import type { SetterZone } from "@sacou/volley-rules";

import type { CourtSessionTimeline } from "../corrections/types.js";
import type { TimelineEntry } from "../event-log/types.js";
import { TEAM_SIDES } from "../score/constants.data.js";
import { onCourtInTheRally } from "../score/on-court.js";
import { getCurrentServingPlayer } from "../score/rotation-rules.js";
import type { CourtSessionState, FinishedMatch, MemberId, TeamSide } from "../score/types.js";
import { bySide } from "./match-results.js";
import { rallyMomentOf } from "./rally-balance.js";
import type { BySide } from "./types.js";

type Entry = TimelineEntry<CourtSessionState>;

/**
 * An active rally of the match, read from the state right **before** its point: the set, the team
 * that served and its server, the rotation and the court of that moment (rule 2 of the statistics).
 */
export interface MatchRally {
  readonly matchId: string;
  readonly pointEventId: string;
  readonly setNumber: number;
  readonly team: TeamSide;
  readonly servingTeam: TeamSide;
  readonly server: MemberId | null;
  readonly setterZones: BySide<SetterZone | null>;
  readonly onCourt: BySide<readonly MemberId[]>;
}

function rallyOf(before: Entry | undefined, entry: Entry): readonly MatchRally[] {
  return rallyMomentOf(before, entry).map(({ match, set, team }) => ({
    matchId: match.matchId,
    pointEventId: entry.event.eventId,
    setNumber: set.setNumber,
    team,
    servingTeam: set.servingTeam,
    server: getCurrentServingPlayer(match),
    setterZones: bySide((side) => match.rotations[side]?.setterZone ?? null),
    onCourt: bySide((side) => onCourtInTheRally(match, set.servingTeam, side)),
  }));
}

/** Every active rally of the timeline, in order, the open match too: one pass over the entries. */
export function ralliesOf({ entries }: CourtSessionTimeline): readonly MatchRally[] {
  return entries.flatMap((entry, index) => rallyOf(entries[index - 1], entry));
}

export interface StatsFlags {
  readonly rotationOn: boolean;
  readonly individualPoints: boolean;
}

export function flagsOf(
  finished: FinishedMatch,
  side: TeamSide,
  individualPoints: boolean,
): StatsFlags {
  return { rotationOn: finished.rotations[side] !== null, individualPoints };
}

/** The members of both teams of a finished match, `teams.a` then `teams.b`, each in its order. */
export function membersOf<T>(
  finished: FinishedMatch,
  lineOf: (memberId: MemberId, side: TeamSide) => T,
): readonly T[] {
  return TEAM_SIDES.flatMap((side) =>
    finished.teams[side].memberIds.map((memberId) => lineOf(memberId, side)),
  );
}
