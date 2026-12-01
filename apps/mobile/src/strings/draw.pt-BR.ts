/** Texts of the draw (screen 07, Sorteio.dc.html). The levels are formatted elsewhere ("3,7"). */

function plural(amount: number, one: string, many: string): string {
  return amount === 1 ? one : many;
}

function reservesPart(reserves: number): string {
  return reserves === 0 ? "" : ` + ${String(reserves)} ${plural(reserves, "reserva", "reservas")}`;
}

export const drawStrings = {
  /** "Racha de terça · 14 confirmados". */
  header: (groupName: string, confirmed: number) =>
    `${groupName} · ${String(confirmed)} ${plural(confirmed, "confirmado", "confirmados")}`,
  /** "2 times de 6 + 2 reservas", "2 times de 5", "4 times de 2 + 1 reserva". */
  title: (teams: number, perTeam: number, reserves: number) =>
    `${String(teams)} times de ${String(perTeam)}${reservesPart(reserves)}`,
  loading: "Sorteando os times…",
  redrawing: "Sorteando de novo…",
  teamNames: { orange: "Laranja", blue: "Azul" },
  /** From the third team on there is no color yet (E4.1): "Time 3". */
  otherTeam: (number: number) => `Time ${String(number)}`,
  teamLevel: (level: string) => `nota ${level}`,
  noName: "Sem apelido",
  meter: {
    caption: "média de nota",
    /** "Diferença 0,1 · ótimo". */
    difference: (gap: string, label: string) => `Diferença ${gap} · ${label}`,
    labels: { great: "ótimo", good: "bom", unbalanced: "desequilibrado" },
    /** "A 3,7 · B 3,6". */
    averages: (parts: readonly string[]) => parts.join(" · "),
    average: (letter: string, level: string) => `${letter} ${level}`,
    /** "Média de nota: Laranja 3,7, Azul 3,6". */
    accessibility: (parts: readonly string[]) => `Média de nota: ${parts.join(", ")}`,
    accessibilityPart: (team: string, level: string) => `${team} ${level}`,
  },
  reservesTitle: "Reservas na fila",
  /** "1 · Davi". */
  reserve: (place: number, name: string) => `${String(place)} · ${name}`,
  player: {
    /** What the screen reader says of a name: "Duda, nota 3,3". */
    accessibility: (name: string, level: string) => `${name}, nota ${level}`,
    lockedSuffix: ", travado",
  },
  /** "Montar times" (question 72): the draw is off, the teams follow the order of arrival. */
  manual: {
    title: "Montar times",
    intro: "Sorteio desligado: os times seguem a ordem de chegada. Toque em dois nomes pra trocar.",
    privacy: "O que você compartilha mostra só os times.",
    rebuild: "Montar de novo",
    notEnough: (minPlayers: number) =>
      `Precisa de pelo menos ${String(minPlayers)} confirmados para montar os times.`,
    /** "Duda saiu da lista. Monte de novo." */
    left: (name: string, others: number) =>
      others === 0
        ? `${name} saiu da lista. Monte de novo.`
        : `${name} e mais ${String(others)} saíram da lista. Monte de novo.`,
    arrived: (amount: number) =>
      `${String(amount)} ${plural(amount, "confirmou", "confirmaram")} depois. Monte de novo para incluir.`,
  },
  /** The strip above the meter, for admins and co-admins (E6.12, criteria 67 and 69). */
  notes: {
    /** "4 dos 14 confirmados estão sem nota conferida." */
    pending: (pending: number, confirmed: number) =>
      `${String(pending)} dos ${String(confirmed)} confirmados estão sem nota conferida.`,
    review: "Conferir notas",
    reviewLabel: (pending: number, confirmed: number) =>
      `${String(pending)} dos ${String(confirmed)} confirmados estão sem nota conferida. Conferir notas`,
    reviewed: "Notas conferidas. Toque em Sortear de novo.",
  },
  /** Question 71: the share is text until there is an image. */
  privacy: "Só admins veem as notas. O que você compartilha mostra só os times.",
  hint: {
    swap: "Toque num nome pra trocar.",
    lock: "Toque em dois nomes do mesmo time ou de times diferentes pra travar.",
    swapSelected: (name: string) => `Você selecionou ${name}. Toque em outro nome pra trocar.`,
    lockSelected: (name: string) => `Toque no parceiro de ${name} pra travar.`,
  },
  notice: {
    lockBroken: (first: string, second: string) => `A trava de ${first} e ${second} saiu.`,
    reserveCannotLock: "Reserva não trava: troque antes.",
    tooManyLocks: (maxLocks: number) => `Dá para travar até ${String(maxLocks)} duplas.`,
    offline: "Sem conexão. O sorteio precisa de internet.",
  },
  swap: "Trocar",
  lock: "Travar dupla",
  unlock: "Destravar",
  redraw: "Sortear de novo",
  confirm: "Confirmar e compartilhar",
  offlineRedraw: "Sem conexão",
  stale: {
    /** "Duda saiu da lista. Sorteie de novo." */
    left: (name: string, others: number) =>
      others === 0
        ? `${name} saiu da lista. Sorteie de novo.`
        : `${name} e mais ${String(others)} saíram da lista. Sorteie de novo.`,
    arrived: (amount: number) =>
      `${String(amount)} ${plural(amount, "confirmou", "confirmaram")} depois do sorteio.`,
  },
  blocked: {
    forbidden: "Só admins sorteiam os times.",
    canceled: "Rodada cancelada.",
    notEnough: (minPlayers: number) =>
      `Precisa de pelo menos ${String(minPlayers)} confirmados para sortear.`,
    disabled: "O sorteio está desligado nesta rodada.",
    offline: "Sem conexão. O sorteio precisa de internet.",
    title: "Sorteio dos times",
  },
  /** The teams did not reach the server (R100, question 182): the flow goes on, the WhatsApp text still went. */
  publishFailed: "Os times não chegaram ao app dos jogadores. Eles recebem pelo WhatsApp.",
  back: "Voltar",
  backToRound: "Voltar à rodada",
  retry: "Tentar de novo",
  openSettings: "Ligar em Ajustes",
  /** The text of "Confirmar e compartilhar": names only, never a level, a position nor an ID (D11). */
  share: {
    heading: (groupName: string, date: string) => `${groupName} · ${date}`,
    team: (team: string, names: readonly string[]) => `${team}: ${names.join(", ")}`,
    reserves: (names: readonly string[]) =>
      `Reservas: ${names.map((name, index) => `${String(index + 1)} ${name}`).join(", ")}`,
  },
  /** Sheet 08, the pre-game (PreJogo.dc.html). "6x0" and the "Pro" badges are out (D9). */
  preGame: {
    sheetLabel: "Configurar partida",
    title: (number: number) => `Partida ${String(number)}`,
    close: "Fechar",
    versus: "x",
    points: "Pontos por set",
    lessPoints: "Menos pontos",
    morePoints: "Mais pontos",
    sets: "Sets",
    bestOf: { one: "1 set", three: "Melhor de 3", five: "Melhor de 5" },
    tieBreak: (points: number) => `Tie-break: ${String(points)} pontos`,
    firstServer: "Saca primeiro",
    /** "A · João": who stands in zone 1, or the team name without rotation. */
    serverOption: (letter: string, name: string) => `${letter} · ${name}`,
    flip: "Sortear",
    rotation: "Rotação de cada time",
    /** "Laranja · 5x1". */
    rotationTab: (team: string, system: string) => `${team} · ${system}`,
    rotationGroup: (team: string) => `Sistema de rotação do ${team}`,
    systems: { livre: "Livre", "4x2": "4x2", "5x1": "5x1", "6x2": "6x2" },
    oneSetter: (team: string, name: string, zone: number) =>
      `Levantador do ${team}: ${name}, começa na posição ${String(zone)}`,
    twoSetters: (first: string, second: string) => `Levantadores: ${first} e ${second}`,
    noSetter: (name: string, zone: number) =>
      `Sem levantador fixo. ${name} começa na posição ${String(zone)}.`,
    fullTeam: (team: string, size: number) => `${team} tem ${String(size)}, sem banco.`,
    /** "Laranja tem 6 e líbero Sofia." (E4.8, D5). */
    withLibero: (team: string, size: number, libero: string) =>
      `${team} tem ${String(size)} e líbero ${libero}.`,
    /** "Laranja tem 6 e banco Davi, Lia." (R96). */
    withBench: (team: string, size: number, bench: string) =>
      `${team} tem ${String(size)} e banco ${bench}.`,
    /** "Laranja tem 6, líbero Sofia e banco Davi." */
    withLiberoAndBench: (team: string, size: number, libero: string, bench: string) =>
      `${team} tem ${String(size)}, líbero ${libero} e banco ${bench}.`,
    benchSeparator: ", ",
    lineup: "Escalação",
    lineupLabel: (team: string) => `Escalação do ${team}`,
    noRotation: (team: string, size: number) => `${team} tem ${String(size)}: sem rotação.`,
    start: "Começar partida",
    starting: "Abrindo a quadra…",
    // After the summary of the court failed with no court on this phone (R103, question 305).
    retry: "Tentar de novo",
    startAnyway: "Começar mesmo assim",
    /** R97, D2: the link of the notice of a match open in another round. */
    openOtherMatch: "Abrir a partida aberta",
    /** R97, D5: the sheet over the 08 when the match open is of a round that already ended. */
    closeOther: {
      title: "Encerrar a partida antiga?",
      body: (date: string | null) =>
        date === null
          ? "Há uma partida aberta de uma rodada que já terminou. Encerrar a antiga e começar esta?"
          : `Há uma partida aberta da rodada de ${date}. Encerrar a antiga e começar esta?`,
      note: "Os pontos dela não se perdem: continuam sendo enviados.",
      confirm: "Encerrar e começar",
      cancel: "Cancelar",
    },
    /** R104: the sheet over the 08 when the match open on this phone is of another account. */
    closeOtherAccount: {
      title: "Fechar a partida de outra conta?",
      body: "Há uma partida aberta por outra conta neste celular. Fechar aqui e começar esta?",
      // True also for a session opened without an account, which nothing ever sends.
      note: "Os pontos dela ficam guardados neste celular. Esta conta não envia nem apaga esses pontos.",
      confirm: "Fechar e começar",
      cancel: "Cancelar",
    },
    blocked: {
      stale: "A lista mudou depois do sorteio. Sorteie de novo.",
      openMatch: "Termine a partida aberta antes.",
      otherRound:
        "Há uma partida aberta em outra rodada. Abra e encerre pelo Menu antes de começar esta.",
      closeOtherFailed: "Não deu para fechar a partida antiga. Tente de novo.",
      failed: "Não deu para começar a partida. Tente de novo.",
      // The summary of the court failed with a network (R103, S4): no new court beside another phone's.
      courtUnread:
        "Não deu para conferir se outro celular já marca esta rodada. Tente de novo ou comece mesmo assim: se outro celular já estiver marcando, os pontos daqui podem ser recusados.",
      // Offline or with the summary unread: with a network the same tap leads to the 09a (R104).
      otherAccount:
        "A quadra desta rodada foi aberta por outra conta neste celular. Conecte-se à internet e tente de novo para assumir a quadra.",
      // The server has nothing of that court: the sheet asks to close it here (R104).
      otherAccountUnsent:
        "A quadra desta rodada foi aberta por outra conta neste celular e não chegou ao servidor. Para começar, feche-a aqui.",
      noAccount: "Entre na sua conta para começar a partida.",
      // The server refused the summary of the court to this account (403, R103).
      noPermission: "Sua conta não marca pontos neste grupo. Peça ao admin para conferir.",
    },
  },
} as const;
