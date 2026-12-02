import type { SetterZone } from "@sacou/volley-rules";

import type { MemberId, TeamSide } from "../score/types.js";
import type { SettingsModality } from "../settings/types.js";
import type { CREDITED_POINT_KINDS, MATCH_RESULTS, MVP_KINDS } from "./constants.data.js";

export type MatchResult = (typeof MATCH_RESULTS)[number];
export type CreditedPointKind = (typeof CREDITED_POINT_KINDS)[number];
export type MvpKind = (typeof MVP_KINDS)[number];

/** One value for each side of the court, `a` then `b`. */
export type BySide<T> = Readonly<Record<TeamSide, T>>;

/** Points a member scored, by "De quem foi?", in the order of `CREDITED_POINT_KINDS`. */
export type PointsByKind = Readonly<Record<CreditedPointKind, number>>;

/** Wins in a row: the longest run, and the run that ends with the last finished match. */
export interface WinStreaks {
  readonly longestWinStreak: number;
  readonly currentWinStreak: number;
}

/** Points scored and conceded while the member stood on the court. */
export interface CourtBalance {
  readonly pointsFor: number;
  readonly pointsAgainst: number;
}

/**
 * The round of a member on one court, from the finished matches only. Only IDs and integers: the
 * screens find the names and compute any percentage. The key order is the contract with the C# port
 * (ADR 0032).
 */
export interface PlayerStats {
  readonly memberId: MemberId;
  readonly matchesPlayed: number;
  readonly wins: number;
  readonly losses: number;
  readonly undecided: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
  readonly plusMinus: number;
  readonly longestWinStreak: number;
  readonly currentWinStreak: number;
  /** One per finished match the member played, in order: E3.9 chains the streaks across rounds. */
  readonly results: readonly MatchResult[];
  readonly pointsByKind: PointsByKind;
}

/** A side of the court counts as a team, whoever plays on it (ADR 0032, P3). */
export interface SideStats extends WinStreaks {
  readonly wins: number;
}

/** By side, `a` then `b`. */
export type SidesStats = Readonly<Record<TeamSide, SideStats>>;

/**
 * A finished match as the projections and the rating need it (E3.9): the teams as in the
 * `MatchStarted`, who of them stood on the court in at least one active rally (the bench that never
 * came in is only in `teams`), and the rallies each side won. The key order is the contract with the
 * C# port.
 */
export interface FinishedMatchResult {
  readonly matchId: string;
  readonly winner: TeamSide | null;
  readonly teams: BySide<readonly MemberId[]>;
  readonly onCourt: BySide<readonly MemberId[]>;
  readonly points: BySide<number>;
}

/** The options of the round that change its summary, from the resolved settings (E3.9). */
export interface RoundSummaryOptions {
  readonly modality: SettingsModality;
  readonly mvpEnabled: boolean;
  readonly mvpByStats: boolean;
  readonly individualPoints: boolean;
}

/** "Time que mais venceu" of screen 12: the side with more wins, `null` on a tie. */
export interface MostWinsHighlight {
  readonly side: TeamSide;
  readonly wins: number;
}

/** "Maior sequência" of screen 12: the side with the longest run of wins, `null` on a tie. */
export interface LongestStreakHighlight {
  readonly side: TeamSide;
  readonly longestWinStreak: number;
}

export interface SideHighlights {
  readonly mostWins: MostWinsHighlight | null;
  readonly longestStreak: LongestStreakHighlight | null;
}

/**
 * A pair or a four of the sand on the ranking of the day (ADR 0048): the same members, in any order,
 * are the same team. Members in the order of the first match of the team.
 */
export interface BeachTeamStanding {
  readonly memberIds: readonly MemberId[];
  readonly wins: number;
  readonly losses: number;
  readonly undecided: number;
  readonly longestWinStreak: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
}

/**
 * The MVP of the day from the scoreboard (question 97). On the court, one member and the side they
 * played the most; on the sand, the team first on the ranking, without a side. `plusMinus` of a
 * team is the balance of its points.
 */
export interface DayMvp {
  readonly kind: MvpKind;
  readonly memberIds: readonly MemberId[];
  readonly side: TeamSide | null;
  readonly matchesPlayed: number;
  readonly wins: number;
  readonly plusMinus: number;
  readonly longestWinStreak: number;
}

/** The balance of a member of a team in one finished match (R105 S4): 0 for who never came in. */
export interface MatchMemberBalance {
  readonly memberId: MemberId;
  readonly onCourt: boolean;
  readonly plusMinus: number;
}

/** A finished match of the summary: `members` in the order of `teams.a`, then `teams.b`. */
export interface RoundFinishedMatch extends FinishedMatchResult {
  readonly members: readonly MatchMemberBalance[];
}

/**
 * The points the team of a member won while the member stood on the court, and how many of them have
 * an answer to "De quem foi?", an error of the opponent too: the coverage of the question (R105 S4).
 * Both 0 with "Pontos individuais" off.
 */
export interface CourtCoverage {
  readonly teamPointsOnCourt: number;
  readonly attributedTeamPointsOnCourt: number;
}

/**
 * The round of a member with the serve and the coverage (R105 S4): `serves` and `servePointsWon` add
 * only the matches with the rotation of the team on.
 */
export interface RoundPlayerStats extends PlayerStats, CourtCoverage {
  readonly serves: number;
  readonly servePointsWon: number;
}

/** The after-game of a court session (E3.9): screens 12, 12b, 14 and 15 read it. */
export interface RoundSummary {
  readonly mvpFormulaVersion: number;
  readonly finishedMatches: readonly RoundFinishedMatch[];
  readonly players: readonly RoundPlayerStats[];
  readonly sides: SideHighlights;
  readonly mvp: DayMvp | null;
  /** Only on the sand; `null` on the court. */
  readonly ranking: readonly BeachTeamStanding[] | null;
}

/** Rallies a team played in some situation (serving, receiving, a rotation) and how many it won. */
export interface RallyTally {
  readonly rallies: number;
  readonly won: number;
}

/** A rotation of a team, by the zone of its setter (in the free system, of the first of the lineup). */
export interface RotationTally {
  readonly index: SetterZone;
  readonly rallies: number;
  readonly won: number;
}

/**
 * Where the points of a team came from, by "De quem foi?": the resolved answers of its active points,
 * and `unattributed` for the points nobody answered, so the six always add up to the points.
 */
export interface TeamPointsByKind extends PointsByKind {
  readonly opponentError: number;
  readonly unattributed: number;
}

/** A set as it was played: each active rally in order, by the side that won it. */
export interface SetStats {
  readonly pointsA: number;
  readonly pointsB: number;
  readonly rallies: readonly TeamSide[];
}

/** A side of a finished match. `rotations` is `null` with the rotation of the team off. */
export interface TeamMatchStats {
  readonly points: number;
  readonly longestRun: number;
  readonly serve: RallyTally;
  readonly reception: RallyTally;
  readonly rotations: readonly RotationTally[] | null;
  /** `null` with "Pontos individuais" off in the round. */
  readonly pointsByKind: TeamPointsByKind | null;
}

/**
 * A member of a team of the match. `onCourt` tells whether the member stood on the court in an active
 * rally; `serves` is known only with the rotation of the team on, and the libero never serves.
 */
export interface MemberMatchStats {
  readonly memberId: MemberId;
  readonly side: TeamSide;
  readonly onCourt: boolean;
  readonly plusMinus: number;
  readonly serves: number | null;
  readonly servePointsWon: number | null;
  readonly pointsByKind: PointsByKind | null;
}

/**
 * The general data of one finished match (R105 S2), computed from the timeline and never recorded.
 * Only IDs and integers; the key order is the contract with the C# port.
 */
export interface MatchStats {
  readonly matchId: string;
  readonly winner: TeamSide | null;
  readonly sets: readonly SetStats[];
  readonly teams: BySide<TeamMatchStats>;
  /** `teams.a` then `teams.b`, each in the order of its team. */
  readonly members: readonly MemberMatchStats[];
}

/** The option of the round that changes the statistics of a match. */
export interface MatchStatsOptions {
  readonly individualPoints: boolean;
}

/** The line of a member in a finished match and the coverage of "De quem foi?" while on the court. */
export interface MemberMatchDetail {
  readonly line: MemberMatchStats;
  readonly coverage: CourtCoverage;
}
