import { skillLevelsStrings } from "./skill-levels.pt-BR";

/** The two ends of the scale under the shortcuts of the sheet 19a, from the shared phrases. */
const [lowestLevel, , , , highestLevel] = skillLevelsStrings.names;

/**
 * Texts of the draw level, "nota do sorteio" on every screen (ADR 0047; E6.12, question 277): the row of
 * screen 19, the sheet 19a, screen 19b and the line of the group screen. Never "rating", never that the
 * matches change it: in the pilot the draw uses only the admin's level, the suggestion or 3,0.
 */
export const ratingsStrings = {
  positions: {
    setter: "Levantador",
    outsideHitter: "Ponteiro",
    opposite: "Oposto",
    middleBlocker: "Central",
    libero: "Líbero",
    any: "Qualquer uma",
  },
  guestOrigin: "entrou pelo WhatsApp",
  badge: {
    suggested: "sugeriu",
    none: "– sem nota",
    confirmedLabel: (name: string, level: string) => `Nota de ${name}: ${level}. Alterar`,
    suggestedLabel: (name: string, level: string) =>
      `${name} sugeriu ${level}, ainda sem nota confirmada. Definir`,
    noneLabel: (name: string) => `${name} sem nota. Definir`,
  },
  pendingLabel: (total: number) =>
    `${total === 1 ? "1 nota do sorteio para conferir" : `${String(total)} notas do sorteio para conferir`}. Conferir`,
  pending: {
    count: (total: number) =>
      total === 1
        ? "1 nota do sorteio para conferir."
        : `${String(total)} notas do sorteio para conferir.`,
    review: "Conferir",
  },
  privacyRow: "Só admins veem a nota. Ela serve para equilibrar os times.",
  /** The head of the column of the levels, over the first section of screen 19 (criterion 66). */
  columnHeader: "Nota do sorteio",
  /** The line of the group screen (criterion 61). */
  groupEntry: {
    text: (total: number) => `Notas do sorteio · ${String(total)} para conferir`,
    label: (total: number) => `Notas do sorteio, ${String(total)} para conferir`,
  },
  optionsRow: {
    title: "Nota do sorteio",
    label: (text: string) => `Nota do sorteio: ${text}. Alterar`,
    confirmed: (level: string) => level,
    suggested: (level: string) => `${level} · sugerida`,
    unknown: "Não sei · definir",
    none: "sem nota · definir",
    /** Under the title on 19c while the draw is off (criterion 65). */
    drawOff: "Usada quando o sorteio estiver ligado.",
  },
  sheet: {
    title: (name: string) => `Nota do sorteio de ${name}`,
    suggested: "sugeriu",
    suggestionBefore: (name: string) => `${name} sugeriu`,
    suggestionAfter: "no cadastro.",
    useSuggestion: (level: string) => `Usar ${level}`,
    less: "Diminuir meio ponto",
    more: "Aumentar meio ponto",
    shortcuts: "Atalhos de nota",
    shortcutLabel: (level: string) => `Nota ${level}`,
    lowest: `1 · ${lowestLevel}`,
    highest: `5 · ${highestLevel}`,
    privacy: (name: string) =>
      `Usada só no sorteio. ${name} não vê a nota, e só admins e co-admins podem mudar.`,
    cancel: "Agora não",
    save: (level: string) => `Salvar ${level}`,
    valueLabel: (level: string) => `Nota ${level}`,
  },
  review: {
    title: "Notas do sorteio",
    header: (groupName: string) => `${groupName} · membros`,
    /** Opened by the draw: "Racha de terça · rodada de ter 3/12" (criterion 68). */
    roundHeader: (groupName: string, day: string) => `${groupName} · rodada de ${day}`,
    intro:
      "O sorteio usa a nota de cada um para montar times parelhos. Confira a sugestão de quem entrou ou ajuste. Quem fica sem nota entra com 3,0.",
    suggested: (level: string) => `sugeriu ${level}`,
    notSuggested: "não sugeriu",
    noAccount: "sem conta",
    adjusted: "você ajustou",
    less: (name: string) => `Diminuir a nota de ${name}`,
    more: (name: string) => `Aumentar a nota de ${name}`,
    confirm: "Confirmar",
    confirmLabel: (name: string, level: string) => `Confirmar ${level} para ${name}`,
    unknown: "Não sei",
    unknownLabel: (name: string) => `Não sei a nota de ${name}`,
    privacy: "Os jogadores não veem as notas.",
    confirmAll: (total: number) => `Confirmar todas (${String(total)})`,
    done: "Nenhuma nota para conferir.",
    partial: (failed: number) =>
      failed === 1
        ? "1 nota não entrou. Tente de novo."
        : `${String(failed)} notas não entraram. Tente de novo.`,
    notAllowedTitle: "Sem acesso às notas",
    notAllowed: "Só admins e co-admins veem as notas.",
    loading: "Carregando as notas",
    loadError: "Não deu para carregar as notas",
    retry: "Tentar de novo",
  },
} as const;
