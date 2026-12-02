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
    /** "Vitória do time Laranja" (the color name, not "A Laranja"); a match without a winner (ADR 0032). */
    winner: (teamName: string) => `Vitória do time ${teamName}`,
    noWinner: "Sem vencedor",
    /** "1º set". */
    set: (setNumber: number) => `${String(setNumber)}º set`,
    /** Team A first: "25 × 21". */
    score: (pointsA: number, pointsB: number) => `${String(pointsA)} × ${String(pointsB)}`,
    scoreLabel: (pointsA: number, pointsB: number) => `${String(pointsA)} a ${String(pointsB)}`,
    noSets: "Nenhum ponto marcado nesta partida.",
    /** What a screen reader says for the chart of a set. */
    evolutionLabel: (set: string, teamA: string, pointsA: number, teamB: string, pointsB: number) =>
      `Evolução do placar do ${set}: ${teamA} ${String(pointsA)}, ${teamB} ${String(pointsB)}`,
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
    /** "Você nesta partida" (R105 S3): only the person, never the numbers of other people (question 310). */
    you: {
      title: "Você nesta partida",
      side: (team: string) => `Você jogou na ${team}`,
      onCourt: "Em quadra",
      bench: "No banco",
      notPlayed: "Você não entrou em quadra",
      plusMinus: "Saldo em quadra",
      serves: "Saques",
      servePoints: "Pontos no seu saque",
      pointsByKind: "Seus pontos",
      /** "Ataques 4 · Bloqueios 1 · Aces 2 · Outros 0". */
      kinds: { attack: "Ataques", block: "Bloqueios", ace: "Aces", other: "Outros" },
      kindFigure: (label: string, points: number) => `${label} ${String(points)}`,
    },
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
