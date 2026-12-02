import type { MyMatches } from "../../../services/api/sacou-api";
import { strings } from "../../../strings/pt-BR";
import { formatPercent, formatSigned } from "./player-card";

const texts = strings.profile.me.trend;

/** How many rounds the trend looks at (R105 S3, criterion 23). */
export const TREND_ROUNDS = 5;

/** "Últimas 5 rodadas: 18 partidas, 61% de vitórias, saldo +14", already in pt-BR. */
export interface TrendModel {
  readonly rounds: number;
  readonly matches: number;
  readonly line: string;
}

/**
 * The trend of the last rounds, from the person's own list of matches (most recent round first): the
 * rounds are the distinct `roundId`s in the order they come. With fewer than five it says how many; with
 * none it is `null`. The balance sums the per-match plus/minus and shows only when every match has it:
 * until the server projection v2 (R105 S4) sends `plusMinus`, the line has no balance, never a made-up one.
 */
export function trendOf(report: MyMatches | undefined): TrendModel | null {
  if (report === undefined) return null;
  const roundIds = [...new Set(report.matches.map((match) => match.roundId))].slice(
    0,
    TREND_ROUNDS,
  );
  const matches = report.matches.filter((match) => roundIds.includes(match.roundId));
  if (matches.length === 0) return null;
  const wins = matches.filter((match) => match.result === "win").length;
  const balances = matches.flatMap((match) => (match.plusMinus === null ? [] : [match.plusMinus]));
  const parts = [
    texts.matches(matches.length),
    texts.winRate(formatPercent(wins, matches.length)),
    ...(balances.length === matches.length
      ? [texts.plusMinus(formatSigned(balances.reduce((sum, value) => sum + value, 0)))]
      : []),
  ];
  return {
    rounds: roundIds.length,
    matches: matches.length,
    line: texts.line(texts.title(roundIds.length), parts),
  };
}
