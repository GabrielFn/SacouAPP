import type { Href } from "expo-router";

/** The routes of the "Eu" tab beyond the account ones. */
export const meRoutes = {
  card: "/me/card",
  /** "Suas partidas" (R105): every match of the season. */
  matches: "/me/matches",
} as const satisfies Readonly<Record<string, Href>>;
