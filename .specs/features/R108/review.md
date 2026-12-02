# R108 - Parecer de layout, toque e movimento (skills de Emil Kowalski)

Analista, 02/12/2026. Parecer só de leitura; nenhum código mudou. Prioridade: severidade (alta,
média, baixa) e esforço (P até ~3 arquivos, M até ~15, G mais que isso). "Captura" = imagem do
emulador listada em `request.md`; "inferido" = lido no código, ainda sem captura que mostre.

## Veredito

O app está sólido no que a regra do projeto já cobra: tokens escalados, piso de 44 dp, números
tabulares, tracking do placar igual ao canvas, abas sem animação e vibração só na quadra. Faltam três
coisas que as skills tratam como base: **(1) quase nenhum botão responde ao toque** (81 `Pressable`,
só um com retorno visual), **(2) o pouco movimento que existe roda na thread JS ou ignora "remover
animações"**, e **(3) dados de pior caso quebram textos**, com o "1 partidas" já na captura da loja.
O app precisa de pouco movimento novo: o ganho maior está no retorno do toque e nos textos.

## Mais importantes (ordem de ataque)

1. **B1** Sem retorno visual ao toque em todo o app (alta, M).
2. **D1** "1 partidas" na aba Eu, também na captura da loja `09-eu` (alta, P).
3. **A1** Título do `BackBar` sem `flexShrink`: um nome de grupo longo passa da borda (alta, P, inferido).
4. **C1** A folha (`BottomSheet`) desliza junto com o escurecido, que sobe como um bloco (média, M).
5. **C2** "Set point" pisca na thread JS, com cor (`useNativeDriver: false`) e ritmo diferente do canvas (média, P).

---

## (a) Layout e tipografia

**A1. Título do BackBar estoura a largura** - `src/ui/BackBar.tsx:33-39`
- Regra: break-ui, *Failure signatures* ("Text overflows its box" → `min-width: 0`; em RN, `flexShrink: 1`).
- Hoje: o `Text` (nos dois modos, `label` e `heading`) fica numa linha `row` sem `flexShrink`. No RN,
  texto sem `flexShrink` não quebra dentro da linha: passa da borda e é cortado. O nome do grupo vai
  até 60 caracteres (`groups/model/create-group.selectors.ts:17`), e o Resumo usa `"<grupo> · N partidas"`.
- Para o usuário: com um nome real como "Racha de Quinta dos Amigos do Condomínio Parque das Árvores",
  o cabeçalho corta no meio e o jogador não sabe de qual grupo é a tela.
- Correção: `flexShrink: 1` nos dois `Text`, `numberOfLines={2}` no `label` e `numberOfLines={2}` no
  `heading` (sem reticências escondendo o nome, já que é texto que identifica: break-ui "wrap names").
- Alta, P. Conferir com o grupo de 60 caracteres da massa de pior caso (S5).

**A2. Botões do rodapé do Sorteio quebram em duas linhas** - `features/draw/ui/DrawFooter.tsx:52`, captura `03-sorteio`
- Regra: break-ui ("Long label overflows fixed-width button"); o canvas manda.
- Hoje: "Travar dupla" e "Sortear de novo" ocupam 2 linhas e "Trocar" 1, então os três botões ficam
  desiguais. `design/mvp/Sorteio.dc.html:105-106` desenha 1 linha, 48 de altura e 15 px peso 600. Com
  fonte 1.3, vão a 3 linhas.
- Correção: `numberOfLines={1}` + `adjustsFontSizeToFit` com `minimumFontScale` 0,8 (token) e `gap`
  `spacing.xs` entre ícone e texto. Se nem a 0,8 couber (fonte 1.3 em 320 dp), o rodapé passa a 2 + 1
  botões (dois em cima, um embaixo), decidido por largura medida e não por aparelho.
- Média, P. **Conflito:** nenhum (volta ao canvas).

**A3. Ritmo vertical irregular nas estatísticas da partida** - `features/match-stats/ui/MatchStatsParts.tsx:80-88`, capturas `08-partida-stats`, `B1`, `C2`
- Regra: apple-design 16 (Craft: "every spacing value is a deliberate choice"; Grouping: proximidade
  indica relação).
- Hoje: `FigureLine` tem `minHeight: minTouchTarget` (44) e **não é tocável**. O título do cartão fica
  colado na 1ª linha (cerca de 60 px), as outras ficam a cerca de 110 px uma da outra, e o cartão
  parece vazio.
- Correção: linha não tocável com `paddingVertical: spacing.s` e sem piso de toque. O piso continua só
  onde há toque.
- Média, P. **Conflito:** `match-stats-ui.test.tsx:140` conta linhas com `touch-floor`, ou seja, foi
  escolha da R105 (talvez para o foco do leitor de tela). Confirmar o motivo no PR da R105 antes de
  mudar. Se for o leitor de tela, `accessible` na linha resolve sem a altura.

**A4. Rótulo espremido pelo número longo** - `MatchStatsParts.tsx:69-75` e `:90`, capturas `08-partida-stats`, `B1`
- Regra: break-ui ("Truncate, wrap, or clamp": nunca cortar números; dar espaço a eles).
- Hoje: "Seus pontos" quebra em 2 linhas de uma palavra porque "Ataques 2 · Bloqueios 0 · Aces 0"
  toma a linha toda. Com ataques de 2 dígitos, o rótulo fica com 1 palavra por linha.
- Correção: `flexWrap: "wrap"` na linha, rótulo com `minWidth: "40%"` e número com `flexShrink: 1` e
  `textAlign: "right"`. Quando o número não couber, ele desce inteiro para a linha de baixo, alinhado à
  direita.
- Média, P.

**A5. Conteúdo cortado no meio da letra atrás do rodapé fixo** - `src/ui/Screen.tsx:61-72`, captura `04-rodada`
- Regra: apple-design 12 ("Scroll edge effects, not hard dividers"); break-ui ("Last row cut off at a
  hard edge mid-glyph").
- Hoje: a lista dos times aparece cortada ao meio ("Dud...") colada no "Sortear times", sem nada que
  separe uma coisa da outra. Parece defeito, não rolagem.
- Correção: linha fina (`accessibilityFloors.hairline`, `colors.borderDivider`) no topo do rodapé,
  visível **só quando há conteúdo por baixo** (derivada de `onScroll`/`onContentSizeChange`, estado
  local da `Screen`, sem cópia). Fade em degradê exigiria SVG ou biblioteca: fica fora.
- Baixa, P. **Conflito:** o canvas não desenha a linha → pergunta Q6.

**A6. Texto pequeno demais em aparelho estreito** - `src/theme/scale.ts:154-159`
- Regra: apple-design 15 e 16 (Flexibility; legibilidade); contexto do racha: sol, braço esticado.
- Hoje: a fonte também cai com o fator de largura (mínimo 0,85). Em 320-360 dp: `legal` 12 → 10,
  `levelCaption` 11 → 9, `court.badge` 10 → 9 (letra "L" do líbero) e `caption` 13 → 11.
- Correção: piso de fonte de 11 dp nos tokens (`accessibilityFloors.text`), aplicado em `fontSizes`,
  `court.fontSizes` e `sheet.fontSizes`, com teste nas 3 larguras.
- Média, P. **Conflito:** `docs/padroes/frontend.md` §2 permite só dois pisos (toque e linha fina).
  Um terceiro precisa de ADR aprovado pelo Gabriel → pergunta Q4.

**A7. Fim de partida deitado: botão cortado e coluna vazia** - captura `02-fim-partida` (tela de fim da quadra)
- Regra: break-ui ("Last row cut off at a hard edge"); apple-design 16 (Simplicity: o mais importante
  é o mais óbvio).
- Hoje: o 2º botão aparece cortado na borda de baixo e a coluna da esquerda tem cerca de 50% de altura
  vazia. Quem está na quadra não vê que existe uma 2ª ação.
- Correção: com o aparelho deitado, os botões ficam fixos no pé da coluna direita e só o texto rola. Se
  `FimPartida.dc.html` desenhar outra coisa, segue o canvas.
- Média, M. Conferir o canvas na fatia S5.

**Já está certo (não mexer):** placar com `letterSpacing` e `lineHeight` do canvas (`ScoreNumber.tsx:14-21`,
`QuadraSol.dc.html:25`); `tabular-nums` em placar, saldo e estatísticas (`Text.tsx:72`); fonte do
sistema com teto 1,3 sem dupla escala (`text-scaling.ts`); fonte da marca condensada sem tracking extra
nos títulos (o canvas não pede).

## (b) Toque e retorno (press, vibração, alvos)

**B1. Quase nenhum toque tem retorno visual** - `src/ui/Button.tsx:101-109` e os 81 `Pressable` do app; só `features/profile/ui/MatchRow.tsx:63` tem `android_ripple`
- Regra: animate-expo §7 ("Feedback on press-in, commit on press-out", `scale: 0.97` em 100-150 ms);
  emil-design-eng ("Buttons must feel responsive"); apple-design §1 ("Respond on pointer-down").
- Hoje: o estilo do `Button` é fixo e nada muda entre o dedo encostar e a ação acontecer. Escritas
  lentas (AD-011, rede ruim na quadra) deixam 300 ms ou mais sem nada na tela.
- Para o usuário: com uma mão, no sol e com pressa, ele toca de novo em "Confirmar e ir para a próxima
  partida" ou em "Vou" por achar que não pegou. É o defeito que mais pesa no "parece app barato".
- Correção (uma aparência só, nos tokens `theme/motion.data.ts`):
  - botões, chips, botões de ícone e pílulas: `transform: [{ scale: 0.97 }]` enquanto o dedo está;
  - cartões grandes (`GroupCard`, `RoundCardFrame`, `TemplateOption`, `CourtOption`): `scale: 0.98`;
  - linhas de lista de largura total (`AccountRow`, `SettingRows`, `MemberRow`, `MatchRow`,
    `NotificationRow`): fundo `rgba(night, 0.06)` em vez de escala (escala em linha cheia parece
    tremida);
  - `pressRetentionOffset` = `spacing.l`, para o dedo que escorrega um pouco não cancelar;
  - tirar o `android_ripple` da `MatchRow`, para ficar igual no app todo (animate-expo: "Android ripple
    only in a Material-styled app");
  - duração: imediata, via `style={({ pressed }) => ...}` do `Pressable` (sem dependência nova). Se a
    Q1 adotar o Reanimated, vira transição de 120 ms `cubic-bezier(0.23, 1, 0.32, 1)`.
- Alta, M (base em `src/ui` primeiro e depois as fatias). **Conflito:** o canvas é estático e não
  desenha o toque. É acréscimo, não troca → pergunta Q3. `frontend.md`: escala e opacidade vêm de
  token (o lint barra número em estilo, exceto `opacity`), e o `pressed` é estado local do `Pressable`
  (registro único respeitado).

**B2. Toque na zona da quadra sem retorno antes da gravação** - `features/court/ui/TeamZone.tsx:29-47`, `features/court/hooks/use-court-feedback.ts:19-27`
- Regra: animate-expo §1 (100+ por dia → quase imperceptível ou nada) e §8 ("Same frame as the visual").
- Hoje: a vibração e o placar novo chegam **juntos**, depois da gravação no SQLite, e isso está certo.
  Não se sabe quanto tempo passa entre o dedo e o placar no Android mais lento.
- Correção: medir primeiro (relógio `performanceClock` já injetado; p95 de toque → placar em 50
  pontos). Se o p95 passar de 100 ms, pintar a zona ao encostar o dedo (camada com opacidade 0 → 0,06,
  sem transição, sem escala). Se ficar abaixo, não fazer nada.
- Média, P (medir) / P (pintar). **Fora de escopo:** marcadores dos jogadores (R107).

**B3. Vibração fora da quadra** - `adapters/expo-haptics-feedback.ts` (só a quadra usa)
- Regra: animate-expo §8 (`selectionAsync` quando um valor passa de um passo; "use it sparingly").
- Hoje: os steppers (`ui/Stepper.tsx`, `draw/ui/PointsStepper.tsx`, passo de nível) e os controles
  segmentados (`ui/SegmentedControl.tsx`, `ui/SegmentBar.tsx`) mudam de valor sem vibrar.
- Correção: porta nova `SelectionFeedback` em `src/ui` (interface + adaptador `expo-haptics` + falso,
  `frontend.md` §3) chamada no `onPress` de cada passo, no mesmo quadro da mudança. Nunca em botão comum
  nem na rolagem.
- Baixa, P/M → pergunta Q2.

**Já está certo:** piso de 44 dp garantido nos tokens (`scale.ts:96-101`, `interactiveHeights`) e
alvos de 48 no voltar e no fechar; confirmação só nas ações destrutivas (apple-design 16, Agency);
vibração da quadra com um tipo por evento e nunca como único retorno (o placar muda junto).

## (c) Movimento

**C1. A folha desliza com o escurecido junto** - `src/ui/BottomSheet.tsx:65-75`; também `features/draw/ui/PreGameLineup.tsx:32`
- Regra: animate-expo RECIPES ("The backdrop derives from the same value"); gestures ("Linked
  values"); emil-design-eng ("exit faster than enter"); review-animations #8 (remover animações).
- Hoje: `Modal animationType="slide"` move a tela inteira do `Modal`, inclusive o `Pressable` de fundo
  com `badgeSurface`. O escurecido sobe de baixo como um bloco em vez de aparecer no lugar. A saída tem
  a mesma duração da entrada e "remover animações" não muda nada.
- Para o usuário: as folhas são frequentes no fluxo (convidado, confirmar fim de rodada, sair do
  sorteio), e o bloco escuro subindo parece tela quebrada.
- Correção: `Modal animationType="fade"` (o escurecido só aparece) e a folha por dentro com
  `translateY` de 100% → 0 em 300 ms `Easing.bezier(0.32, 0.72, 0, 1)` na entrada e 0 → 100% em
  200 ms `Easing.bezier(0.23, 1, 0.32, 1)` na saída. Com "remover animações", só o fade, sem
  deslocamento. Só `transform` e `opacity`, na thread nativa (`useNativeDriver: true` hoje, ou
  Reanimated pela Q1). `PreGameLineup` é tela cheia: mantém o slide e passa a fade com "remover
  animações".
- Média, M. Arrastar para fechar fica fora (precisa de gesture-handler, Q1).

**C2. "Set point" anima cor na thread JS e no ritmo errado** - `features/court/ui/SetPointTag.tsx:28-51`, `features/court/court.data.ts:131`
- Regra: animate-expo, regra 2 e §4/§6 (só `transform`/`opacity`, fora da thread JS); o canvas manda.
- Hoje: `Animated.loop` interpolando `backgroundColor` com `useNativeDriver: false`. Cada quadro passa
  pela thread JS, que na quadra está gravando o log e refazendo o estado, então o pisca engasga
  exatamente no ponto mais tenso do set. O ciclo é de 1,4 s (700 + 700); `QuadraNoite.dc.html:15-16`
  pede 1,1 s ease-in-out.
- Correção: duas camadas, o fundo `accent` parado e por cima uma camada `ballYellowLight` com opacidade
  0 → 1 → 0, `useNativeDriver: true`, 550 ms cada metade, `Easing.inOut(Easing.ease)` (o canvas pede
  ease-in-out). Com "remover animações", tudo parado (como já faz hoje).
- Média, P.

**C3. Ponto "EM QUADRA" do canvas não pulsa no app** - `features/court/ui/ActiveCourtBar.tsx:44-50`; `design/mvp/Inicio.dc.html:16-17, 89`
- Regra: indicação de estado (find-animation-opportunities); o canvas manda.
- Correção: opacidade 1 → 0,35 → 1, 1,4 s, `useNativeDriver: true`, parado com "remover animações".
- Baixa, P. É diferença de hoje em relação ao canvas, e a correção volta a ele.

**C4. Troca de tela ignora "remover animações"** - `src/app/_layout.tsx:216`
- Regra: animate-expo §9 ("Screen transitions become `animation: 'fade'`") e RECIPES (o padrão da
  plataforma, sem mudar).
- Correção: `screenOptions={{ headerShown: false, animation: reduced ? "fade" : "default" }}`, com o
  `reducedMotion` já presente nos serviços (`_layout.tsx:160`). Mover `features/court/hooks/use-reduced-motion.ts`
  para `src/ui` porque passa a ser compartilhado.
- Baixa, P.

**C5. Oportunidades que passaram no filtro** (find-animation-opportunities, no máximo 5)

| # | Local | Hoje | Propósito | Frequência | Movimento proposto |
| --- | --- | --- | --- | --- | --- |
| 1 | `src/ui/Button.tsx` e base (B1) | nenhum retorno | retorno | dezenas/dia | escala 0,97 ao encostar; 120 ms `cubic-bezier(0.23,1,0.32,1)` se houver Reanimated |
| 2 | `BottomSheet.tsx` (C1) | bloco desliza | consistência espacial | ocasional | escurecido em fade + folha 300 ms `(0.32,0.72,0,1)`, saída 200 ms |
| 3 | `summary/ui/MvpHeroCard.tsx` | aparece seco | encanto (raro) | 1x por rodada | entrada uma vez: `scale 0.96 + opacity 0` → 1, 300 ms `(0.23,1,0.32,1)`; com "remover animações", só opacidade 200 ms → Q5 |
| 4 | Sorteio, "Sortear de novo" | times trocam sem sinal | indicação de estado | ocasional | só opacidade dos cartões dos times 1 → 0,4 → 1 em 180 ms ease-out, para ver que mudou mesmo quando os nomes se repetem |

**Rejeitados:** número do placar (100+ por partida e é dado que se lê: tem de trocar seco);
interruptor de ajustes (faixa "toggle em ajustes", sem animação); troca de abas (já sem animação,
certo); entrada das listas da aba Eu e da Rodada (vistas todo dia, o conteúdo já tem de estar lá);
giro dos jogadores na rotação (faixa de 100+ por partida e área da R107).

## (d) Pior caso de dados (break-ui)

| # | Gravidade | Campo | Valor de pior caso | O que acontece | Correção |
| --- | --- | --- | --- | --- | --- |
| D1 | Quebrado | `groupRow.summary` | 1 partida | "1 partidas" (`strings/profile.pt-BR.ts:48`; capturas `09-eu`, `A2`; pendência R105 S3/S4) | singular/plural; um `plural()` só em `strings/plural.ts` no lugar das 4 cópias (`draw`, `mvp-vote`, `stats`, `summary .pt-BR.ts`) |
| D2 | Quebrado | título do `BackBar` | grupo de 60 caracteres | passa da borda (A1) | `flexShrink: 1`, 2 linhas |
| D3 | Feio | nome no `PlayerChip` do Sorteio | apelido de 20 ("Maria Eduarda Silva") | o chip de 3 colunas quebra sem limite e as alturas ficam diferentes (inferido; `PlayerChip.tsx` não tem `numberOfLines`) | `numberOfLines={2}`, nota com `flexShrink: 0` |
| D4 | Feio | rótulo de estatística | "Ataques 12 · Bloqueios 10 · Aces 3" | rótulo com uma palavra por linha (A4) | `flexWrap` |
| D5 | Frágil | `winnerLeft` | limite de vitórias = 1 | "saiu após 1 vitórias" (`strings/court-end.pt-BR.ts:38`) se o limite 1 for aceito | usar o `plural()` comum |
| D6 | Frágil | plural em pt-BR | 0 | `Intl.PluralRules("pt-BR")` põe 0 em "one" ("0 partida") | **não** seguir o cheatsheet aqui: o `plural()` fica `amount === 1`, com teste para 0, 1 e 2 |

**Já aguenta:** nome do grupo na faixa EM QUADRA, em `GroupStatsRow` e no cartão de rodada
(`numberOfLines`); legenda da `MatchRow` em 2 linhas; estados vazios (`EmptyState`, textos de "Suas
partidas"); contagens com números tabulares.

**Massa de pior caso:** break-ui exige mudar o dado, não o componente. Proposta: um segundo conjunto
na massa do emulador (`docs/operacao/teste-no-emulador.md`) com grupo de 60 caracteres, apelidos de 20
e de 1 letra, jogador com 1 partida e 0 vitórias, 1 rodada, fila com 12 reservas e lista de espera
cheia. Fica como regressão para as próximas telas (S5).

## (e) Acessibilidade

- **E1. Remover animações:** só o `SetPointTag` respeita. O `BottomSheet` (C1), o `PreGameLineup`
  (C1) e a troca de tela (C4) não. Média, P.
- **E2. Contraste:** coberto por `theme/contrast.ts` e pelos testes de tema; `textMuted` sobre areia
  dá cerca de 6,9:1. O fundo de toque `night` 0,06 (B1) muda o fundo em menos de 3% de luminância e
  não derruba texto de AA, mas precisa de teste em `contrast.ts` como os demais.
- **E3. Fonte do sistema:** teto 1,3 nos tokens, conforme `frontend.md`. Falta o piso de fonte nos
  aparelhos estreitos (A6, Q4).
- **E4. Retorno sem depender da vibração:** certo na quadra. Os passos com vibração nova (B3) também
  mudam o número na hora.

## Conflitos com as regras do projeto

| Item | Com o quê | Como resolver |
| --- | --- | --- |
| A6 piso de fonte | `frontend.md` §2 (só dois pisos) | ADR com aprovação do Gabriel (Q4) |
| B1 aparência de toque | canvas estático | acréscimo; aprovação na Q3; números em `theme/motion.data.ts` |
| A5 linha acima do rodapé | canvas sem a linha | Q6 |
| A3 piso nas linhas não tocáveis | teste da R105 | confirmar o motivo antes de mudar |
| Reanimated (animate-expo, regra 2) | nenhuma regra do projeto proíbe; o lint já libera `react-native-reanimated` e `react-native-gesture-handler` (`docs/padroes/codigo.md:42`) | dependência nativa nova → AAB novo, sem EAS Update (Q1) |
| D6 `Intl.PluralRules` (ui-cheatsheet) | pt-BR coloquial ("0 partidas") | `plural()` próprio, testado |
| mobile-native (página web `/r` e `/c`) | não lida nesta análise (fora da leitura dirigida) | tarefa curta à parte: `-webkit-tap-highlight-color`, inputs de 16 px, `dvh`, `viewport-fit=cover`, `theme-color` |
