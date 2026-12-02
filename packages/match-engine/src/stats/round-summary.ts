import type { CourtSessionTimeline } from "../corrections/types.js";
import type { MemberId } from "../score/types.js";
import type { SettingsModality } from "../settings/types.js";
import { getBeachRanking } from "./beach-ranking.js";
import { BEACH_MODALITIES, MVP_FORMULA_VERSION } from "./constants.data.js";
import { getMatchResults } from "./match-results.js";
import { getMemberMatchDetails } from "./match-stats.js";
import { getPlayerMvp, getTeamMvp } from "./mvp.js";
import { getPlayerStats } from "./player-stats.js";
import { NO_POINTS } from "./points-by-kind.js";
import { getSideHighlights } from "./side-highlights.js";
import { getSideStats } from "./side-stats.js";
import type {
  BeachTeamStanding,
  DayMvp,
  FinishedMatchResult,
  MemberMatchDetail,
  PlayerStats,
  RoundFinishedMatch,
  RoundPlayerStats,
  RoundSummaryOptions,
  RoundSummary,
} from "./types.js";

type DetailsByMatch = ReadonlyMap<string, readonly MemberMatchDetail[]>;

/** What a member adds over the round from the line of each finished match (R105 S4). */
type MatchExtras = Pick<
  RoundPlayerStats,
  "serves" | "servePointsWon" | "teamPointsOnCourt" | "attributedTeamPointsOnCourt"
>;

const NO_EXTRAS: MatchExtras = {
  serves: 0,
  servePointsWon: 0,
  teamPointsOnCourt: 0,
  attributedTeamPointsOnCourt: 0,
};

export function isBeachModality(modality: SettingsModality): boolean {
  return BEACH_MODALITIES.some((beach) => beach === modality);
}

/** The serve is known only with the rotation of the team on: a `null` adds nothing. */
function addExtras(total: MatchExtras, { line, coverage }: MemberMatchDetail): MatchExtras {
  return {
    serves: total.serves + (line.serves ?? 0),
    servePointsWon: total.servePointsWon + (line.servePointsWon ?? 0),
    teamPointsOnCourt: total.teamPointsOnCourt + coverage.teamPointsOnCourt,
    attributedTeamPointsOnCourt:
      total.attributedTeamPointsOnCourt + coverage.attributedTeamPointsOnCourt,
  };
}

function extrasOf(memberId: MemberId, details: DetailsByMatch): MatchExtras {
  return [...details.values()]
    .flat()
    .filter(({ line }) => line.memberId === memberId)
    .reduce(addExtras, NO_EXTRAS);
}

/**
 * With "pontos individuais" off the attributions still arrive (the server never refuses them, the
 * option may change during the round), but they credit nobody (E3.9, 3.5).
 */
function playersOf(
  timeline: CourtSessionTimeline,
  individualPoints: boolean,
  details: DetailsByMatch,
): readonly RoundPlayerStats[] {
  return getPlayerStats(timeline).map((player) => ({
    ...player,
    pointsByKind: individualPoints ? player.pointsByKind : NO_POINTS,
    ...extrasOf(player.memberId, details),
  }));
}

/** Each finished match with the balance of each member of its teams (R105 S4). */
function finishedMatchesOf(
  matches: readonly FinishedMatchResult[],
  details: DetailsByMatch,
): readonly RoundFinishedMatch[] {
  return matches.map((match) => ({
    ...match,
    members: (details.get(match.matchId) ?? []).map(({ line }) => ({
      memberId: line.memberId,
      onCourt: line.onCourt,
      plusMinus: line.plusMinus,
    })),
  }));
}

function mvpOf(
  { mvpEnabled, mvpByStats }: RoundSummaryOptions,
  players: readonly PlayerStats[],
  finishedMatches: readonly FinishedMatchResult[],
  ranking: readonly BeachTeamStanding[] | null,
): DayMvp | null {
  if (!mvpEnabled || !mvpByStats) {
    return null;
  }
  return ranking === null ? getPlayerMvp(players, finishedMatches) : getTeamMvp(ranking);
}

/**
 * The after-game of a court session, computed from the timeline and the options of the round, never
 * recorded (E3.9): the finished matches with the balance of each member, the statistics of each
 * member with the serve and the coverage of "De quem foi?" (R105 S4), the highlights by side, the
 * MVP of the day from the scoreboard and, on the sand only, the ranking of the day. The open match
 * counts nothing. The key order is the contract with the C# port.
 */
export function getRoundSummary(
  timeline: CourtSessionTimeline,
  options: RoundSummaryOptions,
): RoundSummary {
  const details = getMemberMatchDetails(timeline, { individualPoints: options.individualPoints });
  const finishedMatches = finishedMatchesOf(getMatchResults(timeline), details);
  const players = playersOf(timeline, options.individualPoints, details);
  const ranking = isBeachModality(options.modality) ? getBeachRanking(finishedMatches) : null;
  return {
    mvpFormulaVersion: MVP_FORMULA_VERSION,
    finishedMatches,
    players,
    sides: getSideHighlights(getSideStats(timeline)),
    mvp: mvpOf(options, players, finishedMatches, ranking),
    ranking,
  };
}
