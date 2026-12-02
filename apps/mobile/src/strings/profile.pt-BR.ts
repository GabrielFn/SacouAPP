import { plural } from "./plural";
import { skillLevelsStrings } from "./skill-levels.pt-BR";

/** Texts of the quick profile (screen 27), on the first access and when edited from the account. */
export const profileStrings = {
  title: "Seu perfil de quadra",
  subtitle: "Leva 20 segundos. Ajuda no sorteio.",
  nicknameLabel: "Apelido na quadra",
  nicknameRequired: "Escreva um apelido.",
  nicknameTooLong: "Use até 20 letras.",
  nicknameInvalid: "Use letras, números ou emojis, sem símbolos invisíveis.",
  primaryTitle: "Posição principal",
  othersTitle: "Também jogo de",
  othersNote: "pode marcar mais de uma",
  levelTitle: "Como você se avalia?",
  levelNote: "é só uma sugestão",
  levelGroupLabel: "Sugestão de nível de 1 a 5",
  /** From level 1 to level 5: the shared phrases, the same the sheet 19a reads (criterion 70). */
  levels: skillLevelsStrings.names,
  levelLabel: (level: number, text: string) => `${String(level)}, ${text}`,
  privacy: "O admin do grupo confirma ou ajusta a nota, que só ele vê. Ela é usada no sorteio.",
  done: "Pronto",
  save: "Salvar",
  loading: "Carregando seu perfil",
  loadFailed: "Não deu para abrir seu perfil",
  retry: "Tentar de novo",
  /** Screen 14, "Eu" (Perfil.dc.html). */
  me: {
    title: "Eu",
    settings: "Configurações",
    numbersFromScore: "Os números vêm do placar.",
    share: "Compartilhar",
    editProfile: "Editar perfil",
    completeProfileTitle: "Complete seu perfil",
    completeProfileBody: "Escolha seu apelido para ver seus números.",
    completeProfile: "Completar perfil",
    statsTitle: "Estatísticas",
    allGroups: (year: number) => `Todos os grupos · ${String(year)}`,
    byGroupTitle: "Por grupo",
    emptyStats: "Seus números aparecem depois da primeira partida.",
    loading: "Carregando seus números",
    loadFailed: "Não deu para abrir seus números",
    offlineTitle: "Sem conexão.",
    offlineBody: "Seus números aparecem quando a internet voltar.",
    retry: "Tentar de novo",
    formerGroup: "Ex-jogador",
    groupRow: {
      summary: (matches: number, winRate: string, wins: number) =>
        `${plural(matches, "partida", "partidas")} · ${winRate} (${plural(wins, "vitória", "vitórias")})`,
    },
    /** "Últimas 5 rodadas: 18 partidas, 61% de vitórias, saldo +14" (R105 S3). */
    trend: {
      title: (rounds: number) =>
        rounds === 1 ? "Última rodada" : `Últimas ${String(rounds)} rodadas`,
      matches: (matches: number) => plural(matches, "partida", "partidas"),
      winRate: (rate: string) => `${rate} de vitórias`,
      plusMinus: (value: string) => `saldo ${value}`,
      line: (title: string, parts: readonly string[]) => `${title}: ${parts.join(", ")}`,
    },
    /** "Suas partidas" (R105): the section of the tab and its own screen. */
    matches: {
      title: "Suas partidas",
      seeAll: "Ver todas",
      results: { win: "Vitória", loss: "Derrota", undecided: "Sem vencedor" },
      /** The points of the person's team first: "12 × 15". */
      score: (pointsFor: number, pointsAgainst: number) =>
        `${String(pointsFor)} × ${String(pointsAgainst)}`,
      scoreLabel: (pointsFor: number, pointsAgainst: number) =>
        `${String(pointsFor)} a ${String(pointsAgainst)}`,
      bench: "No banco",
      /** The +/− of the person in that match (R105 S4), "saldo +3". */
      balanceLabel: (signed: string) => `saldo ${signed}`,
      formerGroup: "Grupo que você saiu",
      separator: " · ",
      /** "ter., 24 de nov." (ISO weekday 1 = Monday; month 1 = January). */
      day: (weekday: string, day: number, month: string) =>
        `${weekday}, ${String(day)} de ${month}`,
      weekdays: {
        1: "seg.",
        2: "ter.",
        3: "qua.",
        4: "qui.",
        5: "sex.",
        6: "sáb.",
        7: "dom.",
      } as Readonly<Record<number, string>>,
      months: [
        "jan.",
        "fev.",
        "mar.",
        "abr.",
        "maio",
        "jun.",
        "jul.",
        "ago.",
        "set.",
        "out.",
        "nov.",
        "dez.",
      ] as readonly string[],
      loading: "Carregando suas partidas",
      loadFailed: "Não deu para abrir suas partidas",
      offlineTitle: "Sem conexão.",
      offlineBody: "Suas partidas aparecem quando a internet voltar.",
      empty: "Suas partidas aparecem depois da primeira partida.",
      retry: "Tentar de novo",
    },
  },
  /** Screen 15, share the card (Cartinha.dc.html). */
  cardShare: {
    title: "Sua cartinha",
    optionsTitle: "O que aparece",
    showStats: "Mostrar estatísticas",
    whatsapp: "WhatsApp",
    save: "Salvar",
    working: "Preparando a imagem...",
    saved: "Cartinha salva na galeria.",
    note: "A cartinha atualiza a cada rodada. Os números vêm do placar, não de notas dos amigos.",
    openSettings: "Abrir ajustes",
    failures: {
      "capture-failed": "Não deu para gerar a imagem. Tente de novo.",
      "share-unavailable": "Este celular não consegue compartilhar a imagem.",
      "share-failed": "Não deu para compartilhar. Tente de novo.",
      "permission-denied": "Sem permissão para salvar na galeria. Libere nos ajustes do celular.",
      "save-failed": "Não deu para salvar a imagem. Tente de novo.",
    },
  },
  /** The player card (`.kc`): the labels of the six numbers and the season seal. No level, no tier. */
  card: {
    matches: "partidas",
    winRate: "vitórias",
    plusMinus: "saldo",
    longestStreak: "maior seq.",
    mvpCount: "vezes MVP",
    presence: "presença",
    season: (year: number) => `Temporada ${String(year)}`,
    brand: "Sacou",
    alsoPlays: (others: string) => `também ${others}`,
    noValue: "—",
    avatarLabel: (nickname: string) => `Avatar de ${nickname}`,
    /** "Sua cartinha: ponteiro, 48 partidas, ..."; without numbers when the card hides them. */
    label: (position: string | null, numbers: readonly string[]) =>
      [
        position === null ? "Sua cartinha" : `Sua cartinha: ${position.toLocaleLowerCase("pt-BR")}`,
        ...numbers,
      ].join(", "),
    summary: {
      matches: (value: string) => `${value} partidas`,
      winRate: (value: string) => `${value} de vitórias`,
      plusMinus: (value: string) => `saldo ${value}`,
      longestStreak: (value: string) => `maior sequência ${value}`,
      mvpCount: (value: string) => `${value} vezes MVP`,
      presence: (value: string) => `${value} de presença`,
    },
  },
  /** The tiles of screen 14 (`.st`). */
  stats: {
    matches: "partidas",
    wins: (winRate: string) => `vitórias · ${winRate}`,
    plusMinus: "saldo",
    longestStreak: "maior seq.",
    mvpCount: "vezes MVP",
    rounds: "rodadas",
  },
} as const;
