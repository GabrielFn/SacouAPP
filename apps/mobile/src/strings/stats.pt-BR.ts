function plural(amount: number, one: string, many: string): string {
  return `${String(amount)} ${amount === 1 ? one : many}`;
}

/** Screen "Partida" (R105 S2): the general data of one finished match. */
export const statsStrings = {
  match: {
    title: "Partida",
    loading: "Carregando a partida",
    loadFailed: "Não deu para abrir a partida",
    offlineTitle: "Sem conexão.",
    offlineBody: "A partida aparece quando a internet voltar.",
    retry: "Tentar de novo",
    /** The hint of a line of "Suas partidas" that opens this screen. */
    openHint: "Abre os dados da partida",
    /** "Vitória da A Laranja"; a match without a winner (ADR 0032). */
    winner: (team: string) => `Vitória da ${team}`,
    noWinner: "Sem vencedor",
    setsTitle: "Placar por set",
    /** "1º set". */
    set: (setNumber: number) => `${String(setNumber)}º set`,
    /** Team A first: "25 × 21". */
    score: (pointsA: number, pointsB: number) => `${String(pointsA)} × ${String(pointsB)}`,
    scoreLabel: (pointsA: number, pointsB: number) => `${String(pointsA)} a ${String(pointsB)}`,
    noSets: "Nenhum ponto marcado nesta partida.",
    evolutionTitle: "Evolução do placar",
    /** What a screen reader says for the chart of a set. */
    evolutionLabel: (set: string, teamA: string, pointsA: number, teamB: string, pointsB: number) =>
      `Evolução do placar do ${set}: ${teamA} ${String(pointsA)}, ${teamB} ${String(pointsB)}`,
    teamsTitle: "Os times",
    longestRun: "Maior sequência de pontos",
    /** "5 pontos". */
    run: (points: number) => plural(points, "ponto", "pontos"),
    serve: "Pontos no saque",
    reception: "Pontos na recepção",
    /** "18 de 30". */
    tally: (won: number, rallies: number) => `${String(won)} de ${String(rallies)}`,
    /** "60%". */
    percent: (value: number) => `${String(value)}%`,
    separator: " · ",
    rotationsTitle: "Por rotação",
    /** "Rotação 1", by the zone of the setter. */
    rotation: (index: number) => `Rotação ${String(index)}`,
    noRotationRally: "Nenhum rali com rotação.",
    pointsTitle: "De onde vieram os pontos",
    /** "21 de 25 pontos marcados no 'De quem foi?'". */
    coverage: (covered: number, points: number) =>
      `${String(covered)} de ${plural(points, "ponto marcado", "pontos marcados")} no "De quem foi?"`,
    kinds: {
      attack: "Ataque",
      block: "Bloqueio",
      ace: "Ace",
      other: "Outro",
      opponentError: "Erro do adversário",
      unattributed: "Sem resposta",
    },
  },
};
