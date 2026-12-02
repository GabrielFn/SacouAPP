/** "1 partida", "2 partidas", "0 partidas": pt-BR puts 0 in the plural, so only 1 is singular. */
export function plural(amount: number, one: string, many: string): string {
  return `${String(amount)} ${amount === 1 ? one : many}`;
}
