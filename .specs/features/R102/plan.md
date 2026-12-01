# R102 · Ajustes de interface do piloto (8 itens)

**Approved**: pendente. Esperando a leitura do Gabriel e as respostas às perguntas R102-1 a R102-7 (abaixo). Com o Gabriel fora, vale a autonomia do `CLAUDE.md`: seguir as recomendações e registrar em `docs/estado/perguntas.md`.
**Settled mid-build:** none
**Review:** <written when the review is sent>
**Fix pass:** <written when the fix pass is made>

> **Para o Gabriel:** 7 perguntas de produto, todas com recomendação (seção "Open questions"). A que mais muda o resultado é a **R102-4** (item 7): pelo código, a lista de rodadas já põe a encerrada no fim e escreve "Encerrada" no título; a única **etiqueta** (pílula) que a linha mostra continua "Vou" ou "Lista cheia". A recomendação é trocar essa pílula por "Encerrada" e fazer a lista se atualizar sozinha a cada minuto. Diga se a lista que você viu foi a do Início.

## Problem

O Gabriel usou o app no piloto e anotou 8 atritos (pedido literal em `request.md`, prints `quadra-vazia.jpg` e `quadra-com-jogadores.jpg`):

1. Na Escalação (tela 22), o admin toca num jogador e não vê de que ele joga. Para montar a rotação ele precisa lembrar a posição de cada um ou sair da tela.
2. O aviso "Lia e Ana estão fora de ordem" não diz **por que**. O admin não sabe se o "Corrigir" vai acertar o que ele quer.
3. Na folha de configurações da partida (08), o "Escalação" é um link pequeno ao lado do "Começar partida". Quem está com pressa não vê e começa a partida com a escalação padrão.
4. Na tela do grupo, um nome grande quebra embaixo da pílula "+ Nova rodada" e fica espremido. Na tela da rodada isso não acontece, porque o nome fica numa linha só dele.
5. No placar (paisagem), a linha de 3 m tracejada não vai de uma lateral à outra. Pelos prints, com a quadra vazia ela para a ~87% do lado do quadrado (desce de y≈220 a y≈715, num quadrado de 220 a 790) e, com jogadores, a ~96% (até y≈765). Isso vale nos dois times. A quadra fica com cara de quebrada.
6. Na criação de grupo (04), o "Do zero" vem depois dos 4 modelos. Quem já sabe o que quer precisa rolar até o fim.
7. Rodada encerrada não parece encerrada na lista (item 7, causa provável abaixo).
8. Ao trocar o papel de um membro (Admin, Co-admin, Placar, Jogador), a opção marcada não muda na hora. O Gabriel tocou várias vezes, e cada toque a mais manda outra troca ao servidor.

**Quando entregar:** o admin toca num jogador e lê "Ana joga de central; também ponteiro."; o aviso diz "Ana joga de central, mas está no lugar de ponteiro."; o "Escalação" da 08 é um botão com contorno; o nome do grupo fica numa linha inteira abaixo do Voltar; a linha de 3 m encosta nas duas laterais; o "Do zero" é o primeiro cartão da 04; a rodada encerrada tem a pílula "Encerrada" e fica em "Recentes"; e a troca de papel marca a opção nova no mesmo toque.

### Causa provável de cada defeito (leitura do código, sem reproduzir)

- **Item 5 (linha de 3 m).** Em `HalfCourt.tsx`, `AttackLine` desenha um `Svg` com `height="100%"` dentro de um `View` absoluto, que só tem altura pelos `top: 0` e `bottom: 0`, e uma `Line` com `y2="100%"`. São medidas em porcentagem que o `react-native-svg` resolve contra um tamanho do quadrado, e **as props não mudam quando o quadrado muda de tamanho**. O quadrado muda: `computeLandscape` (`court-layout.ts`) usa primeiro a altura estimada da zona e depois a medida (`measuredZoneHeight`), e a faixa da fila (vazia ou com jogadores) muda essa medida. Isso explica por que os dois prints têm comprimentos diferentes. **Hipótese a confirmar no emulador:** pôr uma borda de depuração no `View` da linha. Se o `View` ocupa o lado inteiro e o tracejado não, a porcentagem foi resolvida contra um tamanho velho; se o `View` é curto, a altura vem do layout. A correção proposta (comprimento em número, tirado de `layout.halfCourtSide`) resolve as duas causas. `LineupCourt.tsx` (tela 22) **não** usa SVG: a linha é um `View` com `left: 0`, `right: 0` e borda tracejada, então não tem o mesmo defeito. Ainda assim, conferir no emulador, porque o Android às vezes ignora a borda tracejada de um lado só. `CourtBackdrop.tsx` (login) usa `viewBox` com coordenadas absolutas e também não tem o defeito.
- **Item 7 (rodada encerrada).** `groupRoundsView` já manda a encerrada para "Recentes", que fica abaixo de "Próximas", e escreve "Encerrada · Ver resumo" no título. Encontrei três falhas possíveis: (a) `GroupRoundRow` mostra em toda linha não cancelada o `RoundCardStatus`, com a pílula de presença ("Vou", "Na espera · 2º", "Lista cheia"). Na rodada encerrada, a única **etiqueta** visível continua "Vou", e "Encerrada" é só texto no título. (b) `useGroupRounds` lê o relógio (`wallClockNow()`) só quando a tela desenha, sem nada que a redesenhe. Com a tela aberta, uma rodada que passa do `endsAt` fica em "Próximas" como "Rolando agora" até outro motivo de desenho. (c) O "Encerrar rodada" sem internet não chega ao servidor (`runEndRound` é best effort), e a rodada só termina sozinha 6 h depois do início; o mesmo vale para outro celular até a próxima busca (15 s de `staleTime`, mais o foco). O Início (`round-cards.ts`) não lista encerradas: mostra só o cartão "Ver resumo" por 24 h, sem etiqueta. Se o Gabriel viu o problema no Início, é outro pedido (pergunta R102-4).
- **Item 8 (troca de papel).** `changeRoleMutation.onSuccess` chama `applyCacheEffects`, que **não espera** a nova busca dos membros (`void settleCacheEffects`). A mutação deixa de estar pendente assim que a API responde, `pending` volta a `false` e os chips voltam a ficar ativos, ainda marcando o papel **velho**, até a busca chegar. No meio-tempo, `next !== target.role` compara com o papel velho, e cada toque manda outra troca (enfileirada pelo `scope`). O mesmo acontece em `changeTypeMutation` (Mensalista e Avulso).

## Shape

O plano reusa o que já existe: as posições do perfil que já vêm em `Member` (`primaryPosition` e `otherPositions`), os nomes das posições de `ratings.pt-BR.ts`, as variantes de `Button`, o `settleCacheEffects` (padrão "Adicionando…"), o `useMinuteTick` do resumo e o `layout.halfCourtSide`. Nada de API, nada nativo, nenhuma biblioteca nova. As regras que mudam o que a pessoa vê são funções puras testadas com Vitest sem React: o motivo de cada "fora de ordem", as posições do selecionado, o estado da linha da rodada, o comprimento da linha de 3 m e o papel mostrado durante a troca.

Itens independentes. Cada um é um caminho curto:

1. Toque no chip → `useLineupEditor` (exists) despacha `selection` → `lineupView` (exists) deriva `selectedPositions` (new) de `LineupSource.positionsOf` (new, door 2) → `EditBlock` mostra a linha.
2. `misplacedMembers` (exists) → `misplacedReasons` (new) → `lineupView.warning` vira `{ title, reasons }` → `RoleWarningBanner` (exists) mostra uma linha por jogador.
3. `PreGameSheet` (exists): só troca a variante do botão.
4. `GroupRoundsScreen.GroupTitle` (exists): só muda o arranjo.
5. `HalfCourt` (exists) → `attackLineLength(layout, frame)` (new, puro) → `AttackLine` com números.
6. `CreateGroupTemplateScreen` (exists): o `FromScratchLink` passa para cima da lista.
7. `useGroupRounds` (exists) + `useMinuteTick` (exists) → `groupRoundsView` (exists) → `GroupRoundRow` mostra a pílula `ended` (new kind em `StatusPill`).
8. `useMembersScreen.changeRole` → `role.mutate` → enquanto pendente, `shownRole` (new, derivado de `role.variables`) marca o chip novo → `onSuccess` **espera** `settleCacheEffects` → a lista nova chega e a mutação termina.

```mermaid
flowchart TD
    A["1. toque no chip"] --> B["lineupView (exists)"]
    P["LineupSource.positionsOf (door 2): pré-jogo = members query; partida = CourtRoster"] --> B
    B --> C["EditBlock: linha das posições"]
    M["2. misplacedReasons (new)"] --> B --> W["RoleWarningBanner: título + motivos"]
    R["8. toque no papel"] --> MU["changeRoleMutation"]
    MU -->|"pendente: variables.role"| S["shownRole (derivado) marca o chip"]
    MU -->|"onSuccess: await settleCacheEffects"| Q["cache members (registro único)"]
    Q --> S
    T["7. useMinuteTick"] --> V["groupRoundsView"] --> RR["GroupRoundRow: pílula Encerrada"]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | `warning` de `LineupTeamView` deixa de ser `string` e vira `{ title: string; reasons: readonly string[] }`. Quem lê hoje: `LineupScreen.EditBlock` e os testes de `lineup-selectors`. |
| ports | `LineupSource` ganha `positionsOf(memberId) → { primary, others }`. `CourtRoster` ganha `otherPositionsOf(memberId)`. Quem implementa: `cached-court-roster.ts`, `sample-roster.ts` e as falsas dos testes. |
| stored data | nada (nenhum dado novo no aparelho nem no servidor) |
| readers | tela 22 (pré-jogo e partida), folha 08, tela do grupo, quadra em paisagem e retrato, tela 04, linha de rodada da tela do grupo, folha 19c (membros) |

Data: none. Tudo é lido de consultas que já existem (`members`, `rounds`).

```mermaid
stateDiagram-v2
    [*] --> Saved : papel do cache
    Saved --> Saving : toque num papel diferente (chips travados, o novo já marcado)
    Saving --> Saved : API ok e lista de membros lida de novo
    Saving --> Failed : API recusa (o chip volta ao papel do cache, texto do erro)
    Failed --> Saving : novo toque
```

## Surface

None. Nada consumido fora do app; nenhuma rota de API nova nem alterada.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Padrão novo: atualização otimista pela interface, sem escrever no cache | `const shownRole = role.isPending && role.variables?.target.memberId === target.memberId ? role.variables.role : target.role`; `onSuccess` devolve `settleCacheEffects(...)` (a mutação fica pendente até a lista nova chegar). Vale para papel e tipo. | `onMutate` com `setQueryData` e volta atrás no erro: escreve uma versão do servidor que o servidor não deu, precisa de `cancelQueries`, foto e reversão, e a base não tem nenhum `onMutate` hoje. Já o `variables` é derivado: no erro, some sozinho. |
| 2. Porta `LineupSource.positionsOf` e `CourtRoster.otherPositionsOf` | `positionsOf(memberId): { readonly primary: PrimaryPosition; readonly others: readonly OtherPosition[] }`, com `OtherPosition = Member["otherPositions"][number]`; `positionOf` continua (o "fora de ordem" e o sorteio usam só a principal) | trocar `positionOf` por um objeto: mexe no sorteio, no `defaultLineup` e no motor da próxima partida sem necessidade |

- Nothing else in this change is hard to reverse. Registrar a door 1 em `.specs/STATE.md` como `AD-NNN` depois da aprovação.

## Criteria

### Nomes das posições (valem para S7 e S8)

Em `lineup.pt-BR.ts`, minúsculas, porque entram no meio da frase: `positionNames = { setter: "levantador", outsideHitter: "ponteiro", middleBlocker: "central", opposite: "oposto", libero: "líbero" }`. "Joga de" evita flexionar pelo gênero da pessoa (pergunta R102-2).

### S1: Troca de papel responde no toque (item 8) (P1)

1. WHEN o admin toca "Co-admin" na folha 19c de um Jogador THEN o sistema SHALL marcar "Co-admin" como selecionado no mesmo quadro, antes da resposta da API, e travar os 4 chips de papel e os outros botões da folha (`disabled`) até a lista de membros voltar do servidor.
2. WHILE a troca está pendente THEN um toque em qualquer chip de papel SHALL não mandar nada (o chip está `disabled`); IF chegarem dois toques no mesmo quadro THEN `changeRole` SHALL comparar com `shownRole`, não com o papel do cache.
   - toque em Co-admin, toque de novo em Co-admin antes da resposta → 1 chamada a `changeMemberRole`; toque em Co-admin, resposta ok, lista ainda carregando, toque em Co-admin → 0 chamadas novas (chips ainda travados).
3. WHEN a API responde ok THEN a mutação SHALL continuar pendente até a busca de `["groups", groupId, "members"]` terminar, e só então destravar os chips, já com o papel novo vindo do cache.
4. IF a API recusa (ex.: 409 `groups.last-admin`) THEN o chip SHALL voltar a marcar o papel do cache, o texto do erro SHALL aparecer (`errorText`, como hoje) e os chips SHALL destravar.
5. O mesmo vale para Mensalista/Avulso (`changeTypeMutation`): marca na hora, trava e espera a lista (pergunta R102-6).
6. Nenhum `useState`, contexto ou `setQueryData` guarda o papel novo: ele é derivado de `role.variables` enquanto pendente (regra 1 de `frontend.md`).

### S2: Nome do grupo abaixo do Voltar (item 4) (P1)

7. WHEN a tela do grupo abre THEN a primeira linha SHALL ter o botão Voltar com "Você é admin" (`roleLine`, com `BackBar look="label"`) e, à direita, a pílula "+ Nova rodada" (quando `newRoundPill`); a linha de baixo SHALL ter o nome do grupo em título (`display`, `displayMedium`, `accessibilityRole="header"`), ocupando a largura inteira, igual ao `RoundHeading` da tela da rodada.
8. WHILE o papel não carregou THEN a primeira linha SHALL mostrar "Rodadas" (`groupRounds.title`) ao lado do Voltar; WHILE o nome não carregou THEN a linha do título SHALL mostrar "Rodadas".
   - Com `name = "Racha de vôlei da galera do prédio azul"` em 360 dp de largura → o nome quebra em até 2 linhas, sem nada à direita dele.
9. A linha "Você é admin" que hoje fica embaixo do nome SHALL sair de lá (passa para o lado do Voltar). O alvo do tutorial `newRound` continua na pílula.

### S3: Rodada encerrada com etiqueta (item 7) (P1)

10. WHEN uma rodada da tela do grupo tem estado `ended` THEN a linha SHALL mostrar a pílula "Encerrada" (`StatusPill` com o novo `status="ended"`: fundo `colors.surface`, borda `colors.borderCard`, texto `colors.textMuted`) **no lugar** da pílula de presença; a contagem ("9/12 confirmados") continua.
11. O título da linha encerrada SHALL ser "Ter, 3/11 · Ver resumo" (a palavra "Encerrada" fica só na pílula), e o leitor de tela SHALL dizer "Ter, 3/11, Encerrada, Ver resumo, Ginásio Sesc".
12. WHILE a tela do grupo está aberta e em foco THEN a lista SHALL ser recalculada a cada minuto (`useMinuteTick` com o `Scheduler` dos serviços); WHEN uma rodada passa do `endsAt` THEN ela SHALL sair de "Próximas" e entrar no topo de "Recentes" em até 60 s, sem a pessoa tocar em nada.
   - `endsAt` = 20:00, `now` 19:59:30 → "Próximas", "Rolando agora"; `now` 20:00:30 → "Recentes", pílula "Encerrada".
13. A ordem continua a de hoje: "Próximas" (a mais cedo primeiro) e depois "Recentes" (a mais nova primeiro); a cancelada continua com "Cancelada", sem pílula.
14. O contraste do texto da pílula "Encerrada" SHALL passar AA sobre `colors.surface` (teste com `contrast.ts`).

### S4: "Do zero" primeiro (item 6) (P2)

15. WHEN a tela 04 abre THEN o cartão tracejado "Do zero" SHALL aparecer logo abaixo do título e do subtítulo, **antes** da lista de modelos; tocar nele SHALL abrir a 04a, como hoje.
16. A lista de rádio, o modelo marcado ao abrir ("Racha organizado") e o "Continuar com …" do rodapé SHALL ficar como hoje.

### S5: "Escalação" visível na folha 08 (item 3) (P2)

17. WHEN a folha 08 mostra a rotação de um time com rotação THEN o botão "Escalação" SHALL usar a variante `outline` (contorno `colors.text`, texto em negrito, altura mínima `tokens.sizes.primaryButton`), a mesma do "Tirar na moeda" da folha, e não mais `link`. O texto ("Escalação"), o rótulo do leitor ("Escalação do Laranja"), o `disabled` enquanto começa e a ação continuam iguais.
18. Em 320 dp de largura, a linha "Levantador: Ana" SHALL quebrar antes de empurrar o botão para fora da tela, e o botão SHALL manter ≥ 44 dp de altura.

### S6: Linha de 3 m de lado a lado (item 5) (P1)

19. A linha de 3 m de cada meia quadra do placar SHALL ir de uma lateral à outra do quadrado, encostando por dentro nas duas bordas coloridas, em paisagem e em retrato, com a quadra vazia (0 × 0) e com jogadores.
20. O comprimento SHALL vir de `attackLineLength(layout.halfCourtSide, frame)` = lado do quadrado − 2 × `tokens.court.borderWidths.frame`, passado ao `Svg` e à `Line` em número (sem `"100%"`), e SHALL ser recalculado a cada mudança de `layout` (zona estimada → zona medida, rotação, divisão de tela).
    - lado 200, borda 3 → 194; lado 0 → 0 (nunca negativo); lado 5, borda 3 → 0.
21. A posição da linha (um terço do quadrado, do lado da rede) e o tracejado `6 4` SHALL ficar como hoje.
22. Conferência no emulador: os dois prints refeitos (quadra vazia e quadra com 6 × 8), com o tracejado tocando a borda de cima e a de baixo nos dois times. Tela 22 (`LineupCourt`) conferida junto: a linha já vai de lado a lado e não muda.

### S7: O aviso diz o motivo (item 2) (P1)

23. WHEN há 1 jogador fora de ordem THEN a faixa amarela SHALL mostrar o título "Ana está fora de ordem" (texto de hoje) e, abaixo dele, a linha "Ana joga de central, mas está no lugar de ponteiro.", com "Corrigir" à direita, como hoje.
24. WHEN há 2 THEN o título SHALL ser "Lia e Ana estão fora de ordem" e, abaixo, uma linha por jogador, na ordem do diagrama (4, 3, 2, 5, 6, 1).
25. WHEN há 3 ou mais THEN o título SHALL ser "3 jogadores fora de ordem" e, abaixo, uma linha por jogador (até 6), na mesma ordem.
26. O motivo SHALL usar a posição principal do perfil e o papel do índice em `SLOTS_OF` (o mesmo que decide o "fora de ordem"): `"{nome} joga de {posição}, mas está no lugar de {papel}."`.
    - 5x1, central no índice 1 (ponteiro) → "Ana joga de central, mas está no lugar de ponteiro."; 6x2, central no índice 3 (S2) → "… no lugar de levantador."; 6x2, oposto no índice 3 com outro levantador na quadra → "Bia joga de oposto, mas está no lugar de levantador."; quem joga "qualquer uma", é líbero ou não tem perfil → nunca aparece (como hoje); sistema livre → sem faixa.
27. O leitor de tela SHALL ler o título e os motivos juntos (a faixa continua `accessibilityRole="alert"`).
28. Depois de "Corrigir", quem continuar fora de ordem SHALL continuar com o seu motivo (o `fixRoles` não muda).

### S8: Tocar no jogador mostra as posições (item 1) (P1)

29. WHEN o admin toca num chip da tela 22 e ele fica selecionado THEN o texto "Toque em dois jogadores para trocar" SHALL dar lugar a duas linhas: "{nome} joga de {principal}; também {outras}." e "Toque em outro jogador para trocar."; WHEN a seleção some (segundo toque troca, ou toque no mesmo chip) THEN o texto de antes SHALL voltar.
    - principal central, outras [ponteiro, oposto] → "Ana joga de central; também ponteiro e oposto."
    - principal ponteiro, outras [] → "Ana joga de ponteiro."
    - principal "any" → "Ana joga em qualquer posição."
    - principal `null` (sem perfil, convidado sem posição) → "Ana não informou a posição."
    - outras com a principal repetida → a repetida não aparece; 3 outras → "também levantador, ponteiro e oposto."
30. A primeira troca por toque SHALL continuar igual: o primeiro toque seleciona (agora mostrando as posições) e o segundo, em outro jogador, troca os dois.
31. A linha SHALL ter `accessibilityLiveRegion="polite"`, para o TalkBack ler as posições ao selecionar.
32. As posições SHALL vir do perfil sem cópia: no pré-jogo, da consulta `members` (`positionsOf(members)`); na partida, do `CourtRoster` (`cached-court-roster`, cache do TanStack). O líbero selecionado mostra as dele do mesmo jeito.
33. O botão "Tornar levantador" continua na mesma linha quando cabe e quebra para baixo quando não cabe (`flexWrap`), como hoje.

## Interface (texto exato pt-BR, em `src/strings/`)

| Chave | Texto |
| --- | --- |
| `lineup.positionNames` | levantador, ponteiro, central, oposto, líbero |
| `lineup.misplacedReason(name, plays, slot)` | `${name} joga de ${plays}, mas está no lugar de ${slot}.` |
| `lineup.playsWith(name, primary, others)` | `${name} joga de ${primary}; também ${others}.` (outras unidas por ", " e " e " no fim) |
| `lineup.playsOnly(name, primary)` | `${name} joga de ${primary}.` |
| `lineup.playsAny(name)` | `${name} joga em qualquer posição.` |
| `lineup.noPosition(name)` | `${name} não informou a posição.` |
| `lineup.hintSelected` | `Toque em outro jogador para trocar.` |
| `groupRounds.state.ended` | `Encerrada` (o título passa a usar `groupRounds.endedRowTitle(date)` = `${date} · Ver resumo`) |
| `groupRounds.rowLabel` (encerrada) | `${date}, Encerrada, Ver resumo, ${venue}` |

Componentes (react-composition-patterns): `StatusPill` ganha o `status` explícito `"ended"` (variante, não booleano). `RoleWarningBanner` passa a receber `title` e `reasons` (os motivos como `children` em `<RoleWarningBanner.Reason>` se o desenvolvedor preferir compor; não usar prop booleana de modo). Nada de `forwardRef`. Nenhum número em estilo: tokens.

## Slices e PRs

| Fatia | Item | Arquivos principais | Testes (Vitest) | Emulador |
| --- | --- | --- | --- | --- |
| S1 | 8 | `groups/queries/member-mutations.ts`, `groups/hooks/use-members-screen.ts` (`shownRole`, `shownType`), `groups/ui/MemberOptionsSheet.tsx` (marca o mostrado) | `member-mutations.test.ts` (onSuccess espera a busca; 409 volta), `use-members-screen` (`shownRole` pendente/ok/erro; toque duplo = 1 chamada) | 19c: trocar papel com a rede lenta (`adb shell` + rede do emulador em "EDGE") |
| S2 | 4 | `rounds/ui/GroupRoundsScreen.tsx` | `group-rounds-screen.test.tsx` (BackBar com "Você é admin", título com o nome, "Rodadas" carregando) | tela do grupo com nome longo |
| S3 | 7 | `rounds/model/group-rounds.ts`, `rounds/ui/GroupRoundRow.tsx`, `ui/StatusPill.tsx`, `rounds/hooks/use-group-rounds.ts` (tick), `strings/group-rounds.pt-BR.ts`, teste de contraste em `theme/` | `group-rounds.test.ts` (pílula, título, rótulo, virada do minuto) | rodada encerrada na lista; encerrar uma rodada com a tela aberta |
| S4 | 6 | `groups/ui/CreateGroupTemplateScreen.tsx` | teste de render: "Do zero" antes do `radiogroup` | tela 04 |
| S5 | 3 | `draw/ui/PreGameSheet.tsx` | render: variante `outline` | folha 08 |
| S6 | 5 | `court/ui/HalfCourt.tsx`, `court/model/` (`attackLineLength`) | `attack-line.test.ts` (exemplos do crit. 20, três larguras) | placar paisagem vazio e com jogadores; retrato |
| S7 | 2 | `lineup/model/fix-roles.ts` (`misplacedReasons`), `lineup/model/lineup-selectors.ts`, `lineup/ui/RoleWarningBanner.tsx`, `lineup/ui/LineupScreen.tsx`, `strings/lineup.pt-BR.ts` | `fix-roles.test.ts` (exemplos do crit. 26), `lineup-selectors.test.ts` (1, 2, 3+) | tela 22 com 1 e 3 fora de ordem |
| S8 | 1 | `lineup/model/lineup-source.ts`, `pre-game-lineup-source.ts`, `match-lineup-source.ts`, `draw/model/default-lineup.ts` (`profilePositionsOf`), `court/ports/court-roster.ts`, `adapters/cached-court-roster.ts`, `court/dev/sample-roster.ts`, `lineup/model/lineup-selectors.ts`, `LineupScreen.tsx`, strings | `lineup-selectors.test.ts` (exemplos do crit. 29), `cached-court-roster.test.ts` (outras posições) | tela 22 pré-jogo e partida: tocar, ler, trocar |

- **PR A, "grupo e membros"** (`apps/mobile/src/features/groups`, `features/rounds`, `ui/StatusPill`): S1, S2, S3, S4. ~500 a 700 linhas.
- **PR B, "quadra e escalação"** (`features/lineup`, `features/court`, `features/draw`, `adapters/cached-court-roster`): S5, S6, S7, S8. ~700 a 900 linhas.
- Os dois **podem correr em paralelo** (2 desenvolvedores no app): não dividem arquivo. O único arquivo comum possível é `strings/pt-BR.ts`, e nenhuma fatia precisa mexer nele (as chaves novas entram nos arquivos de texto que já existem). Ordem dentro de cada PR: a da tabela, um commit por fatia.
- **Desenvolvedor: Sonnet** nos dois (não toca `volley-rules` nem `match-engine`; S7 só lê `SLOTS_OF`). **Não é sensível:** não há login, token, pagamento, upload, QR nem dado pessoal novo. As outras posições já vêm na lista de membros que o admin e o placar recebem hoje (`MemberResponse.otherPositions`), e S8 só as mostra na tela 22, a quem já tem essa lista. A troca de papel (S1) continua decidida e conferida pelo servidor; muda só a interface. Sem `revisor-seguranca`.
- **Sabotagens sugeridas ao testador:** (1) `onSuccess` sem esperar a busca (os chips destravam com o papel velho); (2) `changeRole` comparando com `target.role`; (3) `attackLineLength` sem descontar as bordas, ou negativo; (4) motivo usando a posição de `others` no lugar da principal; (5) pílula de presença ainda na linha encerrada; (6) linha das posições que não some quando a seleção some.

## Out of scope

| Excluded | Why |
| --- | --- |
| Etiqueta "Encerrada" no Início | o Início não lista encerradas: mostra o cartão "Ver resumo" por 24 h. Entra só se o Gabriel disser que foi lá (R102-4) |
| Encerrar rodada sem internet chegar ao servidor depois | `runEndRound` é best effort por decisão (E4.12, pergunta 150); mudar isso é outra tarefa |
| Nome "Bjk" por cima de "5x1 · rotação 3" no print com jogadores | defeito visto no print, fora do pedido; registrar em `pendencias.md` |
| Mostrar as posições dentro do chip | o chip tem 31% do quadrado e já leva nome, zona e selos |
| Mudar a regra do "fora de ordem" ou do "Corrigir" | o pedido é mostrar o motivo, não mudar a regra |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Onde mostrar as posições (R102-1) | no lugar da dica, enquanto há seleção | não cobre a quadra nem os chips e mantém o toque de troca | n |
| Formato do motivo (R102-2) | título de hoje + uma linha por jogador, "joga de" | mantém o texto da tela 22 e dá o motivo de cada um | n |
| Variante do "Escalação" (R102-3) | `outline` | mesma da folha ("Tirar na moeda"), sem disputar com o "Começar partida" | n |
| Item 7 (R102-4) | pílula "Encerrada" + atualização por minuto | as duas causas encontradas no código | n |
| "Do zero" (R102-5) | mover o cartão tracejado para cima | menor mudança; o cartão já abre a 04a direto | n |
| Mensalista/Avulso também otimista (R102-6) | sim | mesmo código e mesmo defeito | n |
| "Você é admin" ao lado do Voltar (R102-7) | sim, como na tela da rodada | é o padrão citado pelo Gabriel | n |
| Nomes das posições no meio da frase | minúsculas, forma de `ratings.pt-BR.ts` | um nome por coisa | n |

**Open questions:**

- **R102-1 · Item 1, onde aparecem as posições** (`blocks`). Opções: (1) no lugar de "Toque em dois jogadores para trocar", enquanto um jogador está selecionado: "Ana joga de central; também ponteiro e oposto." + "Toque em outro jogador para trocar."; (2) uma faixa por cima da quadra; (3) uma folha que abre ao tocar e segurar. **Recomendação: 1.** Não cobre a quadra e não muda o gesto de troca.
- **R102-2 · Item 2, formato do motivo** (`blocks`). Opções: (1) o título de hoje ("Lia e Ana estão fora de ordem") e, abaixo, uma linha por jogador: "Ana joga de central, mas está no lugar de ponteiro."; (2) só as frases, sem título; (3) com 3 ou mais, só o título e o motivo no chip ao tocar. **Recomendação: 1.** "Joga de" evita "é central/é levantadora" e a concordância de gênero.
- **R102-3 · Item 3, como destacar o "Escalação"** (`open`). Opções: (1) `outline` (contorno, como "Tirar na moeda"); (2) `secondary` (fundo escuro, como "Corrigir"); (3) botão de largura inteira abaixo da linha do levantador. **Recomendação: 1.** O `secondary` cheio compete com o "Começar partida".
- **R102-4 · Item 7, que lista era** (`blocks`). Pelo código, a tela do grupo já põe a encerrada em "Recentes", no fim. O que falta é a **pílula** (a linha encerrada mostra "Vou") e a lista não se atualiza sozinha quando a hora passa. Era a tela do grupo ou o Início? **Recomendação:** corrigir as duas falhas da tela do grupo (S3); se foi o Início, abrir item à parte.
- **R102-5 · Item 6, "Do zero" primeiro** (`open`). Opções: (a) virar a primeira opção da lista de rádio, com o rodapé "Continuar com Do zero" levando à 04a; (b) só subir o cartão tracejado para antes da lista. **Recomendação: b.** O cartão já é um botão que abre a 04a; misturar no rádio faria o rodapé mudar de destino conforme a escolha.
- **R102-6 · Item 8, Mensalista/Avulso também** (`open`). **Recomendação: sim**, mesmo defeito e mesma correção.
- **R102-7 · Item 4, onde fica "Você é admin"** (`open`). Opções: (1) ao lado do Voltar, com o nome embaixo, igual à tela da rodada; (2) Voltar sozinho, nome embaixo e "Você é admin" embaixo do nome. **Recomendação: 1.**

## Differences from the source

Cada linha depende da resposta indicada; nenhuma confirmada ainda.

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `Escalacao.dc.html`: dica "Toque em dois jogadores para trocar" fixa | com um jogador selecionado, as posições dele e "Toque em outro jogador para trocar." | n - R102-1 |
| `Escalacao.dc.html`: faixa "Lia e Ana estão fora de ordem" | o mesmo título e uma linha de motivo por jogador | n - R102-2 |
| `PreJogo.dc.html`: "Escalação" como link azul | botão com contorno | n - R102-3 |
| `CriarModelo.dc.html`: "Do zero" depois dos modelos | "Do zero" antes dos modelos | n - R102-5 |
| tela do grupo (R97): nome ao lado do Voltar, papel embaixo | papel ao lado do Voltar, nome embaixo | n - R102-7 |

## Sources

- `.specs/features/R102/request.md` - binding - pedido literal e levantamento.
- ![quadra vazia](quadra-vazia.jpg) - binding - linha de 3 m curta com a quadra vazia (~87% do lado).
- ![quadra com jogadores](quadra-com-jogadores.jpg) - binding - linha ainda curta com jogadores (~96%).
- `design/mvp/Escalacao.dc.html`, `PreJogo.dc.html`, `CriarModelo.dc.html`, `Rodada.dc.html` - binding, menos o que "Differences" lista.
- `docs/padroes/frontend.md` - binding - registro único, unidades relativas, interfaces, reducer.
