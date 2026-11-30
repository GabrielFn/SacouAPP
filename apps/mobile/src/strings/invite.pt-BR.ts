/** Texts of the invite screen (19d). */
export const inviteStrings = {
  title: "Convidar para o grupo",
  header: (groupName: string) => `${groupName} · membros`,
  intro: "Quem entrar por este link fica no grupo e vê todas as rodadas.",
  qrLabel: (groupName: string) => `QR do convite do ${groupName}`,
  showOnCourt: "Mostre na quadra para quem chegou.",
  /** The choice of the type (ADR 0090), only with mensalistas on. */
  typeLabel: "Entra como",
  types: {
    regular: {
      name: "Mensalista",
      help: "Mensalista tem prioridade na lista de cada rodada.",
      qrHint: "QR de mensalista. Mostre para quem vai ficar fixo.",
      qrLabel: (groupName: string) => `QR do convite do ${groupName}, para mensalista`,
      whatsapp: "Mandar convite de mensalista",
      message: (groupName: string, link: string) =>
        `Entra no ${groupName} como mensalista: ${link}`,
    },
    dropIn: {
      name: "Avulso",
      help: "Avulso entra na lista quando abrem as vagas dos avulsos.",
      qrHint: "QR de avulso. Mostre na quadra para quem chegou.",
      qrLabel: (groupName: string) => `QR do convite do ${groupName}, para avulso`,
      whatsapp: "Mandar convite de avulso",
      message: (groupName: string, link: string) => `Entra no ${groupName} como avulso: ${link}`,
    },
  },
  linkLabel: (shown: string) => `Link do convite: ${shown}`,
  copy: "Copiar",
  copyLabel: "Copiar o link do convite",
  copied: "Link copiado",
  whatsapp: "Mandar convite no WhatsApp",
  message: (groupName: string, link: string) => `Entra no ${groupName} no Sacou: ${link}`,
  regenerate: "Desativar este link e gerar outro",
  regenerateConfirmTitle: "Desativar este link?",
  regenerateConfirmBody: "Quem tiver o link antigo não entra mais por ele. O novo aparece aqui.",
  regenerateConfirm: "Desativar e gerar outro",
  cancel: "Cancelar",
  activeLinks: {
    title: (count: number) => `Links valendo (${String(count)})`,
    /** "Mensalista · criado em 12 nov · 3 entradas". */
    row: (typeName: string, day: string, uses: number) =>
      `${typeName} · criado em ${day} · ${uses === 1 ? "1 entrada" : `${String(uses)} entradas`}`,
    disable: "Desativar",
    confirmTitle: "Desativar este link?",
    confirmBody: "Quem tiver este link não entra mais por ele.",
    confirm: "Desativar",
    cancel: "Cancelar",
    disableLabel: (typeName: string, day: string) =>
      `Desativar o link de ${typeName.toLowerCase()} criado em ${day}`,
  },
  validity: "O link vale até você desativar.",
  roundHint: "Só para uma rodada? Mande o link da rodada, na tela da rodada.",
  loading: "Gerando o link do convite",
  loadError: "Não deu para gerar o link",
  retry: "Tentar de novo",
  unavailableTitle: "O link de convite ainda não está disponível.",
  unavailableBody: "Ele aparece aqui assim que o endereço do Sacou estiver pronto.",
} as const;
