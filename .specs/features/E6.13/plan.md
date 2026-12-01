# E6.13 · Tutorial interativo do admin

**Approved**: pendente. O Gabriel autorizou seguir com as recomendações antes de ler o plano ("ok, pode seguir com as recomendações", 30/11/2026); o código começa por essa autorização e o plano espera a leitura dele.
**Settled mid-build:** desvios do plano aceitos pelo revisor (Parte 1): (1) o veterano já é tratado na S1 (`firstHome` com grupos); (2) os tokens do tutorial ficam em `theme/tour-tokens.data.ts`, e o contexto é inerte sem provider (telas renderizadas sozinhas); (3) o `TourProvider` fica sempre montado, e o balão só aparece com passo; (4) o teclado fica fixo em `false` até a S5; (5) o foco do TalkBack vai ao contador "Passo N de 5" quando o passo aparece (porta `ScreenReaderFocus`), não ao título. **Parte 2:** (6) o critério 28 (folhas por cima da camada) é garantido pela estrutura: a camada do tutorial é uma `View` irmã das telas e as folhas são `Modal`, conferido no emulador, sem teste automático; (7) o `Screen` avisa a rolagem por uma porta `ScrollSettled` em `src/ui/scroll-settled.ts` (inerte sem ouvinte), fornecida pelo `TourProvider`, no lugar de importar `useTour` (`ui` não depende de `features`); a porta só conta rolagem enquanto há passo pendente; (8) `TourTargetInfo` (`rect` + `wording`) guarda o que o alvo informa, e `TargetRect` volta a ser só geometria; o teclado vem de `useSyncExternalStore` sobre a porta `keyboard`.
**Review:** <written when the review is sent>
**Fix pass:** <written when the fix pass is made>

> **Para o Gabriel:** uma decisão de produto que as respostas 285 a 287 não cobrem ficou com a recomendação seguida e registrada em `perguntas.md` (pergunta 288, abaixo): **quem já usa o app (admins do piloto) não vê o tutorial sozinho** depois do EAS Update; vê só por "Ver o tutorial de novo". As perguntas 289 e 290 são de detalhe.

## Problem

Quem organiza um racha e abre o app pela primeira vez não sabe, olhando a tela, o que cada botão faz nem em que ordem usar. O percurso da E6.12 (`.specs/features/E6.12/percurso.md`) mostra o custo: o admin novo passou ~14 toques sem achar o convite (T2), confundiu o convite do grupo com o link da rodada (T1, T6) e não sabia que o sorteio usa a nota do sorteio (UX1, UX2). A E6.12 já arrumou as telas (cartão "Grupo criado", "Convidar para o grupo" na tela do grupo, um nome por coisa), mas nada explica o caminho para quem chega. O pedido literal: "não apenas as listagens dos passos, mas aparecendo popups nos botões com explicações do que fazem". Evidência numérica: só a do percurso da E6.12; nenhum dado de uso do piloto ainda.

Quando entregar: na primeira vez que o admin novo chega a cada tela do caminho criar grupo → convidar → nova rodada → sortear → quadra, a tela escurece, só o botão da vez fica aceso e um balão diz o que ele faz, com "Próximo", "Pular" e "N de 5". Quem já viu ou pulou não vê de novo, a não ser por "Ver o tutorial de novo".

## Shape

Reusa o padrão de flag local que já existe (`createStoredPushPromptMemory` e `createStoredOnboardingSkip` sobre o `KeyValueStore` de `sacou-cache.db`), os botões que já estão nas telas (embrulhados, sem trocar) e os tokens do `ThemeProvider`; nenhuma biblioteca nova, nada nativo, nada no `app.json`. As regras que mudam o que a pessoa vê (qual passo aparece, quando o tutorial está encerrado, quem é "veterano", onde o balão fica) são funções puras e um reducer em `features/tour/model/`, testados com Vitest sem React.

1. Ao abrir a sessão (logado, fora do onboarding) -> `TourProvider` (new), dentro de `SessionStack` em `app/_layout.tsx` (exists), lê o registro pela porta `TourMemory` (new) -> adaptador `createStoredTourMemory(cacheStore)` (new, door 1) e despacha `loaded`.
2. Cada tela do caminho embrulha o seu botão em `TourTarget` (new) com o passo e a elegibilidade calculada pela tela; enquanto a tela está em foco e o botão está montado, o `TourTarget` mede a posição na janela e despacha `targetShown(step, rect)`; ao sair de foco ou desmontar, `targetHidden(step)`.
3. `tour.reducer.ts` (new) guarda o progresso e os alvos visíveis; o seletor `currentStep(state, window, keyboardOpen)` (new) escolhe o passo que aparece agora, ou nenhum.
4. `TourOverlay` (new), irmão do `Stack` dentro do `TourProvider`, desenha as quatro faixas escuras em volta do alvo, o anel de destaque e o balão posicionado por `balloonPlacement` (new).
5. "Próximo", "Pular", toque no próprio botão e voltar do Android despacham ações; o provider calcula o próximo estado com o mesmo reducer e grava o registro pela `TourMemory` (efeito fora do reducer).
6. "Ver o tutorial de novo" (tela 30, aba Eu) despacha `restarted`, grava e leva ao Início.
7. Saída: o registro `admin-tour` em `sacou-cache.db`, lido de novo na próxima abertura.

```mermaid
flowchart TD
    A["1. SessionStack (exists) -> TourProvider (new)"] -->|load| M["TourMemory (new) -> sacou-cache.db, chave admin-tour (door 1)"]
    M -->|loaded| R["3. tour.reducer + currentStep (new)"]
    T["2. TourTarget (new) nas telas 03, grupo, 06, 07"] -->|targetShown / targetHidden| R
    R --> O["4. TourOverlay (new): faixas, anel, balão"]
    O -->|"5. Próximo / Pular / toque no alvo / voltar"| R
    R -->|"5. save(registro)"| M
    E["6. Tela 30: Ver o tutorial de novo"] -->|restarted| R
```

**Changes underneath**

| Front       | What changes                                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| domain      | nada: o tutorial não toca regra do vôlei, API nem eventos                                                                                                 |
| stored data | uma linha nova em `sacou-cache.db` (`admin-tour`), criada na primeira leitura; nada a migrar. Não é apagada ao sair da conta (como `push-prompt-offered`) |
| readers     | Início (03), tela do grupo (`GroupRoundsScreen`), rodada do admin (06, `AdminRoundScreen`), sorteio (07, `DrawFooter`), Configurações da conta (30)       |

Data: none no servidor. Local: a linha `admin-tour` (door 1), sem dado pessoal (só nomes de passo e um booleano).

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Fresh : loaded sem registro e Início vazio (0 grupos)
    Loading --> Veteran : loaded sem registro e Início com 1 ou mais grupos
    Loading --> InProgress : loaded com registro em andamento
    Loading --> Closed : loaded com registro skipped ou todos os 5 feitos, ou leitura falhou
    Fresh --> InProgress : primeiro passo feito
    InProgress --> InProgress : stepDone (Próximo, toque no alvo, voltar)
    InProgress --> Closed : skipped (Pular) ou o 5º passo feito
    Fresh --> Closed : skipped
    Veteran --> Closed : gravado como skipped
    Closed --> Fresh : restarted (Ver o tutorial de novo)
```

## Surface

None - nothing consumed outside. Nenhuma rota de API nova; nenhuma rota do app nova (a 30 ganha uma linha).

## Landing

| One-way door                                                        | Literal shape                                                                                                                                                                                                                                   | Alternative rejected                                                                                                                                                                                                          |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Registro do tutorial no aparelho                                 | chave `admin-tour` em `sacou-cache.db`, valor JSON `{"v":1,"done":["createGroup","invite"],"skipped":false}`; ids de passo fixos: `createGroup`, `invite`, `newRound`, `draw`, `court`. Valor ilegível ou `v` desconhecido = tutorial encerrado | uma chave por passo (5 linhas, "ver de novo" precisa apagar 5 e não há como ler "pulou" de uma vez); uma flag só "já vi" (não dá para o passo de cada tela aparecer na sua vez); SecureStore (é para segredo, e a flag não é) |
| 2. Padrão novo no app: alvo embrulhado + camada por cima do `Stack` | `<TourTarget step="invite" eligible={...}>{botão}</TourTarget>`; o botão não muda; `TourOverlay` é irmão do `Stack` dentro de `TourProvider`, nunca um `Modal`                                                                                  | `Modal` transparente (no Android, a janela do `Modal` tem origem diferente de `measureInWindow` e cobre os `Modal` das folhas); biblioteca de tour (pedido: sem biblioteca, e as conhecidas usam código nativo ou Reanimated) |

- Nothing else in this change is hard to reverse. Registrar a door 2 em `.specs/STATE.md` como `AD-NNN` (o próximo tutorial, do jogador e da quadra, copia o padrão).

## Criteria

### Passos, textos e alvos (vale para todas as fatias)

| Nº  | id            | Tela e alvo                                                                                                            | Quando o alvo conta                                                   | Título do balão              | Texto do balão                                                                                                                                                                                                       |
| --- | ------------- | ---------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `createGroup` | Início (03): botão "Criar grupo" do estado vazio; com grupos, o "+" do cabeçalho (rótulo "Criar grupo")                | Início carregado, e (0 grupos ou organiza pelo menos 1 grupo)         | Criar grupo                  | Vai organizar o racha? Comece aqui: escolha um modelo e dê um nome ao grupo. Se você recebeu um convite, abra o link que chegou no WhatsApp.                                                                         |
| 2   | `invite`      | Tela do grupo: "Convidar para o grupo" do cartão "Grupo criado"; sem o cartão, o botão com contorno abaixo dos atalhos | quem olha é Admin ou Co-admin e o build tem a base do link de convite | Convidar para o grupo        | Mande o convite do grupo no WhatsApp ou mostre o QR na quadra. Quem entra fica no grupo e vê todas as rodadas.                                                                                                       |
| 3   | `newRound`    | Tela do grupo: "Nova rodada" do cartão; sem o cartão, "+ Nova rodada" do topo                                          | quem olha é Admin ou Co-admin                                         | Nova rodada                  | Marque o dia do jogo. Quem é do grupo confirma presença, a lista e a espera se montam sozinhas, e você manda o link da rodada no WhatsApp.                                                                           |
| 4   | `draw`        | Rodada do admin (06): "Sortear times" (ou "Montar times" com o sorteio desligado)                                      | o botão está na tela                                                  | Sortear times / Montar times | **Sortear:** Com a lista fechada, o app sorteia times parelhos usando a nota do sorteio de cada um. Você ainda pode trocar e travar duplas. **Montar:** Com a lista fechada, você monta os times aqui, do seu jeito. |
| 5   | `court`       | Sorteio (07): "Confirmar e compartilhar"                                                                               | o botão está na tela (times já sorteados ou montados)                 | Confirmar e compartilhar     | Confirme os times e mande no WhatsApp. Depois, em Começar partida, este celular vira o placar da quadra, com a rotação e a fila "quem perde sai".                                                                    |

Textos fixos: contador "{N} de 5" (leitor de tela: "Passo {N} de 5"); botões "Próximo", "Pular" (leitor de tela: "Pular o tutorial") e, no passo 5, "Concluir" no lugar de "Próximo". Linha da tela 30: "Ver o tutorial de novo", com a ajuda "Os balões voltam a aparecer no caminho de criar grupo, rodada e sorteio.". Todos em `src/strings/tour.pt-BR.ts`, ligados em `pt-BR.ts`, e passando em `one-name-per-thing.test.ts` (convite do grupo, link da rodada, nota do sorteio).

### S1: O balão aparece no "Criar grupo" do Início e some para sempre com Próximo ou Pular (P1)

A fina de ponta a ponta: registro, reducer, seletor, provider, alvo, camada e balão, com um passo só.

**Acceptance Criteria**

1. WHEN uma conta sem registro `admin-tour` abre o Início e a lista carrega com 0 grupos THEN o sistema SHALL escurecer a tela inteira (inclusive a barra de abas) com o token `colors.tourScrim`, deixar sem escurecer só o retângulo do botão "Criar grupo" do estado vazio, com um anel de destaque `colors.accent` de espessura `borderWidths.thick` afastado `spacing.xs` do botão, e mostrar o balão do passo 1 com o título "Criar grupo", o texto da tabela, "1 de 5", "Próximo" e "Pular".
2. WHEN o admin toca "Próximo" no passo 1 THEN o sistema SHALL fechar a camada, gravar `{"v":1,"done":["createGroup"],"skipped":false}` e não mostrar o passo 1 de novo, nem depois de fechar e abrir o app.
3. WHEN o admin toca "Pular" em qualquer passo THEN o sistema SHALL fechar a camada, gravar `skipped: true` e não mostrar mais nenhum passo (1 a 5) até "Ver o tutorial de novo".
4. WHEN o admin toca o próprio botão destacado THEN o sistema SHALL executar a ação do botão (abrir a tela 04 "Criar grupo") e marcar o passo como feito, igual a "Próximo".
5. WHILE a camada está aberta, IF o admin toca fora do botão destacado e fora do balão THEN o sistema SHALL ignorar o toque (nada abre, a camada fica).
6. IF a leitura do registro falha THEN o sistema SHALL tratar o tutorial como encerrado e não mostrar balão nessa abertura (melhor nenhum balão do que um repetido); IF a gravação falha THEN o estado em memória SHALL seguir avançado nessa abertura.
   - leitura rejeita → nenhum balão; gravação rejeita depois de "Próximo" → o balão não volta nessa abertura.
7. WHILE o Início está carregando, em erro ou "sem conexão e sem cache" THEN o sistema SHALL não mostrar balão; WHEN a lista chega THEN o balão SHALL aparecer sem a pessoa tocar em nada.
8. IF o registro tem `v` diferente de 1 ou não é JSON válido THEN o sistema SHALL tratar como encerrado (`skipped: true`).
   - `"lixo"` → encerrado; `{"v":2,...}` → encerrado; `{"v":1,"done":["xyz"],"skipped":false}` → passo desconhecido ignorado, o resto vale.
9. O balão SHALL ocupar 86% da largura da janela (token, não pixel), com fundo `colors.surface`, raio `radii.card`, espaçamentos de `tokens.spacing`, e ficar abaixo do alvo quando cabe abaixo; senão acima; senão encostado na margem de baixo da área segura, sem nunca cobrir o alvo.
   - alvo no topo (y = 10% da altura) → balão abaixo; alvo no rodapé (y = 90%) → balão acima; alvo no meio com fonte grande e balão mais alto que os dois espaços → balão na base, sobre a faixa escura, sem cobrir o alvo; com sobreposição inevitável, o balão vai para o lado com mais espaço e o alvo continua tocável na parte que sobra.
10. "Próximo", "Pular" e "Concluir" SHALL ter alvo de toque ≥ 44 dp (piso de `tokens`), e o texto do balão SHALL contrastar AA com o fundo do balão (teste em `src/theme/` com `contrast.ts`).
11. WHILE a camada está aberta THEN o sistema SHALL esconder do TalkBack o resto da tela (`importantForAccessibility="no-hide-descendants"` no contêiner do `Stack`) e o foco SHALL ir para o título do balão; a ordem de leitura SHALL ser "Passo 1 de 5", título, texto, "Próximo", "Pular o tutorial".
12. WHERE a escala de fonte do sistema está no máximo THEN o texto do balão SHALL respeitar o teto de `font-scale-limits.ts` e o balão SHALL crescer em altura sem cortar texto (critério 9 decide a posição); testado em três larguras (pequeno, médio e grande) com os tokens escalados.
13. WHILE a camada está aberta, WHEN o admin aperta voltar do Android THEN o sistema SHALL fechar o balão e marcar só o passo da vez como feito (igual a "Próximo"), sem navegar.
14. O registro SHALL continuar depois de "Sair" da conta (é do aparelho e não tem dado pessoal), como `push-prompt-offered`.

### S2: Na tela do grupo, "Convidar para o grupo" e depois "Nova rodada" (P1)

Dois passos seguidos na mesma tela, só para quem organiza.

**Acceptance Criteria**

15. WHEN o Admin ou Co-admin chega à tela do grupo com os passos 2 e 3 por fazer THEN o sistema SHALL mostrar o passo 2 ("2 de 5") destacando o "Convidar para o grupo" do cartão "Grupo criado. Agora:" (ou, sem o cartão, o "Convidar para o grupo" com contorno abaixo dos atalhos).
16. WHEN o admin toca "Próximo" no passo 2 THEN o sistema SHALL marcar `invite` e mostrar na mesma tela o passo 3 ("3 de 5") destacando o "Nova rodada" do cartão (ou, sem o cartão, o "+ Nova rodada" do topo).
17. WHEN o admin toca o "Convidar para o grupo" destacado THEN o sistema SHALL abrir a 19d e marcar `invite`; WHEN volta à tela do grupo THEN o passo 3 SHALL aparecer.
18. IF quem olha é Jogador ou Placar THEN o sistema SHALL não mostrar os passos 2 e 3 (o alvo não é elegível; o passo não é marcado).
19. IF o build não tem a base do link de convite (`inviteBaseUrl === null`, sem botão de convite) THEN o sistema SHALL pular para o passo 3 sem marcar o passo 2.
20. IF o passo 1 não foi feito (a pessoa entrou no grupo por outro caminho) THEN o passo 2 SHALL aparecer do mesmo jeito: cada passo depende só de si, e o contador mostra o número fixo do passo.
21. WHILE a tela do grupo está carregando (cabeçalho ou rodadas sem resposta) THEN o sistema SHALL não mostrar balão; o alvo SHALL ser medido de novo quando o layout da tela muda (o cartão "Grupo criado" chega e empurra os botões), e o anel SHALL acompanhar a posição nova.

### S3: Rodada e sorteio, os passos 4 e 5 (P1)

**Acceptance Criteria**

22. WHEN o admin chega à rodada (06) com "Sortear times" na tela e o passo 4 por fazer THEN o sistema SHALL mostrar o passo 4 com o título "Sortear times" e o texto "Sortear" da tabela.
23. WHERE o sorteio está desligado na rodada (o botão é "Montar times") THEN o passo 4 SHALL ter o título "Montar times" e o texto "Montar" da tabela.
24. IF a rodada não oferece o botão (encerrada, cancelada, ou o papel não sorteia) THEN o passo 4 SHALL não aparecer e não ser marcado.
25. WHEN o sorteio (07) mostra os times com "Confirmar e compartilhar" e o passo 5 está por fazer THEN o sistema SHALL mostrar o passo 5 com "5 de 5" e o botão "Concluir" no lugar de "Próximo".
26. WHEN o admin toca "Concluir" ou o próprio "Confirmar e compartilhar" THEN o sistema SHALL marcar `court` e, com os 5 passos feitos, encerrar o tutorial.
27. IF a 07 está bloqueada (menos confirmados que o mínimo, sem conexão, sorteio proibido) ou ainda sorteando THEN o passo 5 SHALL não aparecer; o botão desabilitado (`canConfirm` falso) também não conta como alvo.
28. IF uma folha (`ConfirmSheet`, pré-jogo 08, pedido de notificação) se abre por cima com a camada aberta THEN a folha SHALL ficar por cima e, ao fechar, o balão SHALL continuar no mesmo passo.

### S4: "Ver o tutorial de novo" e quem já usava o app (P2)

**Acceptance Criteria**

29. WHEN a conta abre o Início pela primeira vez sem registro `admin-tour` e a lista carrega com 1 ou mais grupos THEN o sistema SHALL gravar `skipped: true` e não mostrar nenhum balão (pergunta 288, recomendação seguida: quem já usava o app antes do EAS Update não é interrompido).
30. WHEN a pessoa toca "Ver o tutorial de novo" na seção "Mais" da tela 30 (Configurações da conta, pela engrenagem da aba Eu) THEN o sistema SHALL gravar `{"v":1,"done":[],"skipped":false}` e levar ao Início.
31. WHEN o Início abre depois de "Ver de novo" com 1 ou mais grupos e a pessoa organiza pelo menos um THEN o passo 1 SHALL destacar o "+" do cabeçalho (rótulo "Criar grupo"); se ela não organiza nenhum, o passo 1 SHALL não aparecer e os outros seguem a regra de cada tela.
32. A linha "Ver o tutorial de novo" SHALL aparecer para toda conta (Jogador também; os passos 2 a 5 só aparecem para quem organiza).

### S5: Bordas da tela (P2)

**Acceptance Criteria**

33. WHILE o teclado está aberto (porta `keyboard` dos serviços) THEN o sistema SHALL não mostrar balão; WHEN ele fecha THEN o balão SHALL aparecer, se o passo ainda conta.
34. WHILE a janela está mais larga que alta THEN o sistema SHALL não mostrar balão (o app é retrato, `app.json`; a guarda vale para o modo quadra, que gira).
35. IF o retângulo do alvo não está inteiro dentro da área visível da janela (tela rolada, alvo abaixo da dobra) THEN o passo SHALL não aparecer nem ser marcado nessa visita; o alvo SHALL ser medido de novo quando a tela rola até parar (`onMomentumScrollEnd`/`onScrollEndDrag` do `Screen`) e, se ficar inteiro visível, o balão SHALL aparecer.

- alvo de 48 dp com y = 95% da altura → não aparece; depois de rolar e o alvo ficar em y = 60% → aparece.

36. WHEN a tela do alvo perde o foco (outra tela por cima, troca de aba, toque numa notificação) THEN a camada SHALL fechar sem marcar o passo; ao voltar, o balão SHALL reaparecer.
37. WHEN o tamanho da janela muda (divisão de tela, rotação) THEN o alvo SHALL ser medido de novo e o balão reposicionado pelo critério 9.

## Interface (componentes, contexto, reducer)

Tudo em `apps/mobile/src/features/tour/` (fatia nova), salvo onde dito:

- `ports/tour-memory.ts`: `interface TourMemory { load(): Promise<TourRecord | null>; save(record: TourRecord): Promise<void> }` (porta junto do consumidor, regra 3). `null` = sem registro; rejeição = falha de leitura (critério 6).
- `adapters/stored-tour-memory.ts` (em `src/adapters/`): `createStoredTourMemory(store: KeyValueStore)`, chave `admin-tour`, parse e validação do JSON (critério 8). A falsa dos testes é um `KeyValueStore` em mapa, como nos testes de `stored-onboarding-skip`. Entra em `Services` (`services-context.tsx`) e em `realServices` (`app/_layout.tsx`), **fora** de `clear-session.ts` (critério 14).
- `model/tour-steps.ts`: `TOUR_STEPS = ["createGroup","invite","newRound","draw","court"] as const`, `type TourStepId`, `TOUR_LENGTH`.
- `model/tour.reducer.ts` (puro, `switch` exaustivo sem `default`): estado `{ progress: { kind: "loading" } | { kind: "ready"; done: readonly TourStepId[]; skipped: boolean; known: boolean }; targets: Readonly<Partial<Record<TourStepId, TargetRect>>> }`. Ações: `loaded`, `loadFailed`, `firstHome` (classifica novo ou veterano, critério 29), `targetShown`, `targetHidden`, `stepDone`, `skipped`, `restarted`. Guarda só o que não se deriva (regra 1): o passo da vez não é guardado.
- `model/tour.selectors.ts`: `currentStep(state, { window, keyboardOpen })` → `{ step, rect, number } | null` (primeiro passo de `TOUR_STEPS` não feito, com alvo visível e inteiro na janela, critérios 33 a 35); `toRecord(state)`; `homeTourEligible(groups)` (critério 1 e 31, usa `organizes`).
- `model/balloon-placement.ts`: `balloonPlacement(rect, window, balloonHeight, insets)` → `{ side: "below" | "above" | "bottom"; top }` (critério 9).
- `ui/TourProvider.tsx`: `useReducer(tourReducer)`; carrega pela `TourMemory`; expõe o contexto `TourContext` com a interface `{ state: { current }, actions: { register, unregister, next, skip, restart, targetPressed }, meta: { stepNumber, total } }` (react-composition-patterns: estado, ações e meta). Ao despachar uma ação que muda o progresso, calcula `tourReducer(state, action)` e chama `memory.save(toRecord(next))` fora do reducer. Renderiza `children` e, como irmão, `TourOverlay`.
- `ui/TourTarget.tsx`: `interface TourTargetProps { step: TourStepId; eligible: boolean; children: ReactNode }`; `View` com `collapsable={false}` e `ref` (React 19, sem `forwardRef`), `onLayout` → `measureInWindow` → `register`; desmonta ou perde foco (`useIsFocused`) → `unregister`. Não muda o botão nem o `onPress`; o toque no alvo marca o passo por `onTouchEnd` capturado no embrulho (o `onPress` original continua).
- `ui/TourOverlay.tsx`: quatro `View` escuras que seguram o toque (`onStartShouldSetResponder`), o anel com `pointerEvents="none"`, e o balão composto: `<TourBalloon><TourBalloon.Counter/><TourBalloon.Title/><TourBalloon.Body/><TourBalloon.Actions/></TourBalloon>`, sem prop booleana de modo; o último passo usa a variante `actions="finish"` (explícita) no lugar de um `isLast`.
- Voltar do Android: porta nova `BackPress { onBack(handler: () => boolean): () => void }` em `features/tour/ports/` com adaptador em `src/adapters/` sobre `BackHandler` (a `BackGuard` da quadra só bloqueia).
- Telas mexidas: `app/(tabs)/index.tsx` (passo 1: `GroupsStateView`/`EmptyState` precisa expor um ponto para embrulhar a ação "Criar grupo", por `children` ou um slot, sem prop booleana de modo; e o "+" do `AppHeader`), `FirstStepsCard.tsx` e `GroupRoundsScreen.tsx` (passos 2 e 3), `AdminRoundScreen.tsx` (`RoundFooter`, passo 4), `DrawFooter.tsx` (passo 5), a tela 30 (`features/account`) e `app/_layout.tsx` (`TourProvider` em volta do `Stack`, só para `signedIn && !onboarding`).
- Tema: `colors.tourScrim` (reusar o valor de `sheetTokens.scrim`, 62% da noite) e `tokens.sizes.tourBalloonWidth` = 86% em `src/theme/`; nenhum número no componente.

## Slices e partes

- **S1** (fina, ponta a ponta): registro + reducer + seletores + provider + alvo + camada + balão + strings, só o passo 1 no estado vazio do Início. Critérios 1 a 14.
- **S2**: passos 2 e 3 na tela do grupo. Critérios 15 a 21.
- **S3**: passos 4 e 5. Critérios 22 a 28.
- **S4**: veterano e "Ver o tutorial de novo". Critérios 29 a 32.
- **S5**: teclado, paisagem, alvo fora da tela, foco, redimensionar. Critérios 33 a 37.

Estimativa: ~1.200 a 1.500 linhas com testes. **Uma parte** se ficar abaixo de ~1.500; se passar, **Parte 1 = S1 + S2** e **Parte 2 = S3 + S4 + S5**. Um commit por fatia.

**Desenvolvedor: Sonnet.** Não é tarefa sensível: não há login, token, pagamento, upload, QR (o passo 2 só destaca o botão que leva ao QR) nem dado pessoal (o registro tem só ids de passo; nenhum nome, e-mail ou `MemberId`). Sem `revisor-seguranca`. `react-composition-patterns` vale (componentes novos e mexidos).

## Test cases (Vitest, sem React, salvo onde dito)

- `tour.reducer.test.ts`: cada ação a partir de cada estado do diagrama; `stepDone` repetido não duplica; `skipped` depois de tudo feito; `restarted` limpa `done` e `skipped`; `targetHidden` de passo sem alvo não quebra; o `switch` exaustivo (ação nova reprova no `tsc`).
- `tour.selectors.test.ts`: `currentStep` com passos 2 e 3 visíveis → 2; com 2 feito → 3; com 2 sem alvo (sem `inviteBaseUrl`) → 3; carregando → `null`; `skipped` → `null`; teclado aberto → `null`; largura > altura → `null`; alvo com y + altura > altura da janela → `null`; alvo com y < 0 → `null`. `homeTourEligible`: 0 grupos → sim; 2 grupos, admin em 1 → sim; 2 grupos só como Jogador → não. Classificação `firstHome`: sem registro + 0 grupos → novo; sem registro + 1 grupo → veterano gravado como `skipped`.
- `balloon-placement.test.ts`: os quatro exemplos do critério 9 em três tamanhos de janela (pequena 320×568, média 390×844, grande 430×932), e com a altura do balão da fonte no teto.
- `stored-tour-memory.test.ts`: sem linha → `null`; JSON válido → registro; `"lixo"`, `v: 2`, `done` com id desconhecido (critério 8); `getItem` rejeita → `load` rejeita; `setItem` grava o JSON exato do critério 2.
- `end-session.test.ts` (já existe): acrescentar que `admin-tour` continua depois de sair (critério 14).
- Componentes (Testing Library, como nas telas atuais): `TourOverlay` com rótulos e papel de cada botão, "Passo 1 de 5", foco no título, toque na faixa escura não chama nada, "Próximo" chama `next`, "Pular" chama `skip`, passo 5 mostra "Concluir"; `TourTarget` registra e desregistra ao desmontar.
- Tema: contraste AA do texto do balão sobre `colors.surface`; `tourScrim` e a largura do balão nas três larguras; botões com piso de 44.
- Strings: `no-hardcoded-text.test.ts` e `one-name-per-thing.test.ts` passam com `tour.pt-BR.ts`.
- **Sabotagens sugeridas ao testador:** (1) `currentStep` sem a checagem de "alvo inteiro na janela"; (2) `stepDone` que grava `skipped: true`; (3) veterano classificado como novo; (4) toque na faixa escura que passa para o botão de baixo; (5) passos 2 e 3 elegíveis para o Jogador; (6) `admin-tour` apagado em `clear-session.ts`.
- **Emulador** (`docs/operacao/teste-no-emulador.md`, `pm clear` antes): conta nova → Início (balão 1) → Próximo → Criar grupo → tela do grupo (balão 2, depois 3) → Nova rodada → publicar → rodada (balão 4) → Sortear (com 2 contas de teste confirmadas ou "Pôr alguém na lista") → 07 (balão 5) → Concluir. Repetir com Pular no passo 2; com "Ver o tutorial de novo"; com fonte do sistema no máximo; com TalkBack ligado no passo 1. Capturas só das telas mexidas.

## Out of scope

| Excluded                                                             | Why                                                                                                                                              |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Percurso do jogador (convite, Vou, cartinha)                         | resposta 286: parte futura                                                                                                                       |
| Tutorial da quadra detalhada (placar, rotação, menu 23, correção 24) | resposta 286: parte futura; e a quadra gira e tem folhas próprias                                                                                |
| Balão na folha de pré-jogo (08, "Começar partida")                   | a 08 é uma folha por cima da 07; o passo 5 explica o "Começar partida" no texto (pergunta 290)                                                   |
| Rolar a tela sozinho até o alvo                                      | precisaria do `ref` do `ScrollView` de cada tela; os alvos escolhidos ficam na primeira dobra (E6.12, critério 8a) e o critério 35 cobre o resto |
| Animação do balão                                                    | sem pedido; a camada aparece e some sem animação (respeita "reduzir movimento" por construção)                                                   |
| Página web (`/r`, `/c`)                                              | o pedido é "no app"                                                                                                                              |
| Registro por conta no servidor                                       | não há dado do servidor a guardar; o registro é do aparelho                                                                                      |

## Assumptions

| Assumption                                        | Chosen default                                                                                                 | Rationale                                                                                       | Confirmed?                      |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------- |
| Os 5 passos e seus alvos                          | os da tabela (Criar grupo; Convidar para o grupo; Nova rodada; Sortear/Montar times; Confirmar e compartilhar) | resposta 286 lista os 5; os alvos vêm da E6.12 (T1, T2, UX17)                                   | y (286) - os alvos, n           |
| Textos dos balões                                 | os da tabela                                                                                                   | seguem o glossário da E6.12 (convite do grupo, link da rodada, nota do sorteio)                 | n                               |
| Quem já usa o app (pergunta 288)                  | sem registro e com 1 ou mais grupos no primeiro Início = veterano, gravado como pulado                         | não interromper os admins do piloto que já sabem o caminho                                      | n (recomendação seguida)        |
| Onde fica "Ver o tutorial de novo" (pergunta 289) | linha na seção "Mais" da tela 30, aberta pela engrenagem da aba Eu                                             | a 14 tem design próprio e é a vitrine da cartinha; a 30 já é a lista de "Termos", "Privacidade" | n (recomendação seguida)        |
| "Pular"                                           | encerra o tutorial inteiro                                                                                     | é o que "Pular" diz; "Ver de novo" desfaz                                                       | y (287: "Pular sempre visível") |
| Toque no botão destacado                          | executa a ação e conta como "Próximo"                                                                          | é o "interativo" do pedido: o balão ensina usando o botão de verdade                            | n                               |
| Toque na área escura                              | ignorado                                                                                                       | evita fechar sem querer; "Pular" está sempre visível                                            | n                               |
| Voltar do Android                                 | igual a "Próximo" no passo da vez, sem navegar                                                                 | não prende a pessoa nem encerra tudo por um gesto reflexo                                       | n                               |
| Registro depois de "Sair"                         | continua                                                                                                       | é do aparelho, sem dado pessoal; quem sai e entra não revê                                      | n                               |
| Visual                                            | `tourScrim` = o `scrim` das folhas, anel laranja `accent`, balão `surface` 86% da largura                      | não há tela no design; usa só tokens existentes                                                 | n                               |

**Open questions:**

- **288 · Admins que já usam o app** (`open`, recomendação seguida). Opções: (1) sem registro e com 1 ou mais grupos na primeira abertura depois do update = não vê sozinho, só por "Ver o tutorial de novo"; (2) todo mundo vê na primeira vez de cada tela, inclusive quem já usa. **Recomendação: 1.** O piloto já tem admins que conhecem o caminho; para eles, cinco balões depois de um update é interrupção. Quem entrou por convite (jogador) também cai no 1 e não vê nada, que é o certo para o percurso do admin.
- **289 · Onde fica "Ver o tutorial de novo"** (`open`, recomendação seguida). Opções: (1) seção "Mais" da tela 30 (engrenagem da aba Eu); (2) uma linha nova na tela 14, fora do design. **Recomendação: 1.**
- **290 · Passo 5 em "Confirmar e compartilhar" (07) ou em "Começar partida" (08)** (`open`, recomendação seguida). **Recomendação: 07.** A 08 é uma folha por cima da 07 e precisaria do balão dentro dela; o texto do passo 5 já nomeia "Começar partida". Se o Gabriel quiser o balão na 08, vira um passo da parte da quadra.

## Differences from the source

None - não há tela de tutorial em `design/mvp/` nem em `design/telas/`; os botões destacados são os que já existem, sem mudança de texto nem de lugar.

## Sources

- `.specs/features/E6.13/request.md` - binding - pedido literal e respostas 285 a 287.
- `.specs/features/E6.12/percurso.md` e `ux.md` - non-binding - tropeços T1, T2, T6 e UX1, UX2, UX17 que escolhem os passos e os textos.
- `design/mvp/Inicio.dc.html`, `Rodada.dc.html`, `Sorteio.dc.html`, `Convidar.dc.html` - binding para as telas onde o balão aparece (nada nelas muda).
- `docs/padroes/frontend.md` - binding - registro único, unidades relativas, interfaces, reducer.
