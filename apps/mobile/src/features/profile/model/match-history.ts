import type { MyMatch, MyMatches } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { isoWeekdayOf, parseIsoDate } from "../../rounds/model/round-dates";
import { formatSigned } from "./player-card";

const texts = strings.profile.me.matches;

/** How many matches the "Eu" tab lists before "Ver todas" (question 312). */
export const MATCHES_ON_THE_TAB = 10;

export type MatchResult = MyMatch["result"];

/** One line of "Suas partidas": what it says, already in pt-BR. */
export interface MatchLineModel {
  readonly key: string;
  readonly result: MatchResult;
  /** "Vitória", "Derrota" or "Sem vencedor". */
  readonly resultLabel: string;
  /** The person's team first: "12 × 15". */
  readonly score: string;
  /** "ter., 24 de nov." */
  readonly day: string;
  /** The group, or "Grupo que você saiu" (question 311). */
  readonly group: string;
  /** "No banco" when the person never stood on the court in a rally; `null` otherwise. */
  readonly bench: string | null;
  /** The +/− of the person in the match, "+3" or "−2" (R105 S4); `null` on the bench or while unknown. */
  readonly balance: string | null;
  /** A group the person left: no arrow, no tap (question 311). */
  readonly locked: boolean;
  /** What screen "Partida" opens (R105 S2): only ids. */
  readonly target: { readonly groupId: string; readonly roundId: string; readonly matchId: string };
  /** What a screen reader says for the whole line. */
  readonly accessibilityLabel: string;
}

/** The section of the tab: up to ten lines and whether "Ver todas" shows. */
export interface MatchesSectionModel {
  readonly lines: readonly MatchLineModel[];
  readonly hasMore: boolean;
}

/** One round of the screen "Suas partidas": "ter., 24 de nov. · Racha de terça" and its matches. */
export interface MatchRoundModel {
  readonly key: string;
  readonly title: string;
  readonly lines: readonly MatchLineModel[];
}

/** "ter., 24 de nov."; the text as it came when it is not a calendar day. */
export function matchDayOf(localDate: string): string {
  const date = parseIsoDate(localDate);
  if (date === null) return localDate;
  return texts.day(
    texts.weekdays[isoWeekdayOf(date)] ?? "",
    date.getDate(),
    texts.months[date.getMonth()] ?? "",
  );
}

export function matchLineOf(match: MyMatch): MatchLineModel {
  const resultLabel = texts.results[match.result];
  const group = match.groupName ?? texts.formerGroup;
  const bench = match.onCourt ? null : texts.bench;
  const day = matchDayOf(match.localDate);
  const balance = match.onCourt && match.plusMinus !== null ? formatSigned(match.plusMinus) : null;
  return {
    key: `${match.roundId}:${match.matchId}`,
    result: match.result,
    resultLabel,
    score: texts.score(match.pointsFor, match.pointsAgainst),
    day,
    group,
    bench,
    balance,
    locked: !match.canOpen,
    target: { groupId: match.groupId, roundId: match.roundId, matchId: match.matchId },
    accessibilityLabel: [
      resultLabel,
      texts.scoreLabel(match.pointsFor, match.pointsAgainst),
      balance === null ? null : texts.balanceLabel(balance),
      day,
      group,
      bench,
    ]
      .filter((part) => part !== null)
      .join(", "),
  };
}

/** The section of the "Eu" tab, or `null` when there is nothing to show (criterion 9). */
export function matchesSectionOf(report: MyMatches | undefined): MatchesSectionModel | null {
  if (report === undefined || report.matches.length === 0) return null;
  return {
    lines: report.matches.slice(0, MATCHES_ON_THE_TAB).map(matchLineOf),
    hasMore: report.matches.length > MATCHES_ON_THE_TAB,
  };
}

/** Under a line of the tab: "ter., 24 de nov. · Racha de terça · No banco". */
export function tabCaptionOf(line: MatchLineModel): string {
  return [line.day, line.group, line.bench].filter((part) => part !== null).join(texts.separator);
}

/** Under a line of the screen, where the round title already has the day and the group: "No banco" or nothing. */
export function roundCaptionOf(line: MatchLineModel): string | null {
  return line.bench;
}

/** Every match of the season, grouped by round in the order of the server (most recent first). */
export function matchRoundsOf(report: MyMatches): readonly MatchRoundModel[] {
  return report.matches.reduce<readonly MatchRoundModel[]>((rounds, match) => {
    const { roundId } = match;
    const line = matchLineOf(match);
    const last = rounds.at(-1);
    if (last?.key === roundId) {
      return [...rounds.slice(0, -1), { ...last, lines: [...last.lines, line] }];
    }
    const title = [line.day, line.group].join(texts.separator);
    return [...rounds, { key: roundId, title, lines: [line] }];
  }, []);
}
