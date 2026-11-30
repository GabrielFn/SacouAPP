import type { TourStepId } from "../features/tour/model/tour-steps";

interface BalloonText {
  readonly title: string;
  readonly body: string;
}

/** The balloons of the admin tour (E6.13): one per step, in the words of the glossary of E6.12. */
export const tourStrings = {
  steps: {
    createGroup: {
      title: "Criar grupo",
      body: "Vai organizar o racha? Comece aqui: escolha um modelo e dê um nome ao grupo. Se você recebeu um convite, abra o link que chegou no WhatsApp.",
    },
    invite: {
      title: "Convidar para o grupo",
      body: "Mande o convite do grupo no WhatsApp ou mostre o QR na quadra. Quem entra fica no grupo e vê todas as rodadas.",
    },
    newRound: {
      title: "Nova rodada",
      body: "Marque o dia do jogo. Quem é do grupo confirma presença, a lista e a espera se montam sozinhas, e você manda o link da rodada no WhatsApp.",
    },
    draw: {
      title: "Sortear times",
      body: "Com a lista fechada, o app sorteia times parelhos usando a nota do sorteio de cada um. Você ainda pode trocar e travar duplas.",
    },
    drawManual: {
      title: "Montar times",
      body: "Com a lista fechada, você monta os times aqui, do seu jeito.",
    },
    court: {
      title: "Confirmar e compartilhar",
      body: "Confirme os times e mande no WhatsApp. Depois, em Começar partida, este celular vira o placar da quadra, com a rotação e a fila “quem perde sai”.",
    },
  } as const satisfies Readonly<Record<TourStepId | "drawManual", BalloonText>>,
  counter: (number: number, total: number) => `${String(number)} de ${String(total)}`,
  counterLabel: (number: number, total: number) => `Passo ${String(number)} de ${String(total)}`,
  next: "Próximo",
  finish: "Concluir",
  skip: "Pular",
  skipLabel: "Pular o tutorial",
  restart: "Ver o tutorial de novo",
  restartHelp: "Os balões voltam a aparecer no caminho de criar grupo, rodada e sorteio.",
} as const;
