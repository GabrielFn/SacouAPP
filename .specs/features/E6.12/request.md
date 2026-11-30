# E6.12 · Revisão do fluxo de grupo para o admin

Pedido do Gabriel, 29/11/2026, literal:

> o gerenciamento do grupo pro admin ta muito confuso, o convite pra entrar no grupo depois que alguem aceita não esta aparecendo como mensalista, na parte de membros quando alguem aceita o convite do grupo eu nao consegui achar onde fica os membros do grupo, apenas da rodada, temos que revisar esse fluxo de forma que fique claro o que é convite do grupo e o que é da rodada, tambem deve ser mais facil identificar os membros do grupo e da rodada. os membros da rodada devem ser listados apenas dentro da rodada

Resposta dele no chat, 29/11/2026 (pergunta 264 de `docs/estado/perguntas.md`, como transcrita pelo orquestrador):

1. O tipo de quem entra pelo convite do grupo é **escolhido pelo admin ao gerar o convite** (mensalista ou avulso). Cada link ou QR carrega o tipo.
2. O link da rodada (`/r`) continua pondo a pessoa como avulso (ADR 0070, D2).
3. Isso muda a regra de `docs/dominio/grupos.md:17` e `:21` ("todo membro novo entra Jogador e avulso").

Orientação nova do Gabriel, 29/11/2026, literal (repassada pelo orquestrador):

> analise como se fosse um usuario sem entendimento do app, e tente facilitar o maximo possivel sem perder funcionalidade

Como o orquestrador a detalhou: pensar o fluxo pelos olhos de quem nunca abriu o app (menos telas e menos toques, nomes óbvios, nenhuma função perdida) e, quando uma função mudar de lugar, dizer para onde ela foi.

Pedido do Gabriel sobre as notas, 29/11/2026, literal (repassado pelo orquestrador):

> a revisao de notas tambem parece meio escondido, e dificil de entender para que serve, o que acha? se for necessario vc pode propor mudancas nas telas pra melhorar a UX, pode colocar um especialista em UX pra analisar tambem

A análise de UX está em `.specs/features/E6.12/ux.md` (achados UX1 a UX18) e foi aplicada ao plano na seção "Análise de UX" (fatia nova S10, notas do sorteio).

Capturas: nenhuma veio com o pedido. As telas que a tarefa mexe estão em `design/mvp/`: `Grupos.dc.html` (17), `AjustesGrupo.dc.html` (18), `Membros.dc.html` (19), `NotaMembro.dc.html` (19a), `RevisarNotas.dc.html` (19b), `MembroOpcoes.dc.html` (19c), `Convidar.dc.html` (19d), `Rodada.dc.html` (06), `Sorteio.dc.html` (07), `RodadaJogador.dc.html` (26), `Inicio.dc.html` (03), `AdicionarJogador.dc.html` (21). O percurso no emulador como usuário novo está em `.specs/features/E6.12/percurso.md`.
