# R108 - Acabamento de layout, toque e movimento

**Approved**: <pendente - só com as palavras do Gabriel>
**Settled mid-build:** none
**Review:** <escrito quando a revisão for enviada>
**Fix pass:** <escrito quando a passada de correção for feita>

> **Depende do Gabriel (ver Open questions):** Q1 (Reanimated, dependência nativa e AAB novo), Q3
> (aparência de toque que o canvas não desenha) e Q4 (piso de fonte, muda `frontend.md` §2). As
> fatias S1 a S3 não dependem de Q1 nem de Q4 e podem andar com as recomendações se o Gabriel estiver
> fora (regra híbrida do `CLAUDE.md`). A S6 só com o "sim" dele.

## Problem

Hoje quase nenhum controle do app muda de aparência quando o dedo encosta (81 `Pressable`, um com
retorno). Na quadra, com sol, uma mão e pressa, o jogador não sabe se o toque pegou e toca de novo,
pior ainda com escrita lenta pela rede. O pouco movimento que existe roda na thread JS (o "Set point"
engasga enquanto a quadra grava) ou ignora "remover animações" (folhas, troca de tela). A folha de
baixo sobe com o escurecido como um bloco. Dados reais quebram textos: "1 partidas" está na captura que
vai para a loja (`09-eu`), e um nome de grupo longo passa da borda do cabeçalho. Evidência: capturas
do emulador e parecer em `review.md`.

Depois da entrega, todo toque responde na hora, as folhas aparecem sem o bloco escuro deslizando, o
"Set point" pisca sem engasgar no ritmo do canvas, "remover animações" vale para o app todo e nenhum
texto de pior caso quebra nas telas revisadas.

## Shape

Reusa os tokens escalados (`theme/scale.ts`), o serviço `reducedMotion` já injetado e os componentes
base de `src/ui`. Não cria camada nova de estado. As regras que mudam o resultado (plural, piso de
fonte, escolha da aparência de toque por variante e tempos de movimento) ficam em funções puras e
tokens com Vitest (`src/strings`, `src/theme`, `src/ui/*.ts`).

1. dedo encosta → `PressableScale`/`PressableRow` (door 2) - lê `pressed` do `Pressable` e aplica escala ou fundo de `theme/motion.data.ts` (door 1)
2. `BottomSheet` (exists) - `Modal` com fade; a folha anima `translateY` na thread nativa com as curvas de `motion.data.ts`; lê `reducedMotion` (exists)
3. `SetPointTag` e `ActiveCourtBar` (exists) - opacidade em laço com `useNativeDriver: true`; parados com "remover animações"
4. `SessionStack` em `app/_layout.tsx` (exists) - `animation: "fade"` quando "remover animações" está ligado
5. textos: `strings/plural.ts` (new) usado pelos `*.pt-BR.ts`; `BackBar`, `DrawFooter`, `MatchStatsParts`, `PlayerChip` (exists) com regras de quebra

```mermaid
flowchart LR
    T[1. toque] --> P[PressableScale / PressableRow]
    P --> M[(theme/motion.data.ts)]
    S[2. BottomSheet] --> M
    S --> R[reducedMotion]
    L[3. SetPointTag / ActiveCourtBar] --> R
    N[4. Stack screenOptions] --> R
    X[5. strings/plural.ts] --> V[telas: Eu, Resumo, Sorteio, Partida]
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | nada |
| stored data | nada |
| readers | todas as telas com controles de `src/ui`; Eu, Partida, Sorteio, Rodada, quadra (Set point), Início (EM QUADRA) |

Data: none - só apresentação.

## Surface

None - nothing consumed outside.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Tokens de movimento | `src/theme/motion.data.ts`: `pressScale = { control: 0.97, card: 0.98 }`, `pressedFillAlpha = 0.06`, `durations = { press: 120, sheetIn: 300, sheetOut: 200, setPointHalf: 550, liveDotHalf: 700 }`, `curves = { easeOut: [0.23, 1, 0.32, 1], sheet: [0.32, 0.72, 0, 1] }` | números soltos em cada componente: o lint já barra, e cada tela inventaria a sua curva |
| 2. Toque como componente composto | `src/ui/PressableScale.tsx` (botão, chip, ícone, cartão; prop `size: "control" \| "card"`) e `src/ui/PressableRow.tsx` (linha de largura total, fundo) | prop booleana `rowStyle` num só componente (react-composition-patterns: variante explícita); `android_ripple` (só Android e com outra cara) |
| 3. (só se Q1 = sim) Reanimated 4 | `npx expo install react-native-reanimated`, transição de 120 ms nos componentes da door 2 | `Animated` do núcleo com `useNativeDriver` (é o caminho das S1 a S5: não quebra o EAS Update) |
| 4. (só se Q4 = sim) Piso de fonte | `accessibilityFloors.text = 11` + ADR emendando `frontend.md` §2 | deixar 9-10 dp em 320-360 dp |

- Nothing else in this change is hard to reverse

## Criteria

### S1: o botão principal responde ao toque e os textos de pior caso da aba Eu e do cabeçalho não quebram (P1)

A fatia mais fina de ponta a ponta: token, componente base, um texto e a conferência no emulador.
Tudo sem dependência nova, então vai por EAS Update.

**Arquivos:** `src/theme/motion.data.ts` (new), `src/theme/motion.test.ts` (new), `src/ui/PressableScale.tsx` (new), `src/ui/Button.tsx`, `src/ui/BackBar.tsx`, `src/strings/plural.ts` (new) + teste, `src/strings/profile.pt-BR.ts`, `src/strings/{draw,mvp-vote,stats,summary,court-end}.pt-BR.ts`.

1. WHILE o dedo está sobre um `Button` habilitado THEN o sistema SHALL desenhá-lo com `scale` 0,97 e voltar a 1 quando o dedo sai, com a ação só no `onPress` (ao soltar).
2. IF o `Button` está `disabled` ou `busy` THEN o sistema SHALL manter a escala 1 ao toque.
3. WHILE o dedo se afasta até `spacing.l` da borda do botão THEN o sistema SHALL manter o toque válido (`pressRetentionOffset`).
4. WHEN a aba Eu mostra um grupo com 1 partida THEN o sistema SHALL escrever "1 partida · 100% (1 vitória)".
   - 0 → "0 partidas"; 1 → "1 partida"; 2 → "2 partidas" (teste do `plural()`).
5. The `strings` SHALL ter um único `plural(amount, one, many)`, sem as 4 cópias locais, e `winnerLeft` SHALL usá-lo (1 → "após 1 vitória").
6. WHEN o `BackBar` recebe um título de 60 caracteres numa janela de 320 dp THEN o sistema SHALL quebrá-lo em até 2 linhas dentro da tela, sem passar da borda direita.
7. The escala do toque SHALL vir de `motion.data.ts` (nenhum número de escala em componente).

### S2: todo controle tocável responde ao toque

**Arquivos:** `src/ui/PressableRow.tsx` (new); `src/ui/{IconButton,Chip,PillButton,SegmentBar,SegmentedControl,Stepper,RadioTiles,Switch,TabBar,ErrorStrip,NoticeStrip}.tsx`; linhas e cartões: `account/ui/AccountRow`, `groups/ui/{GroupCard,MemberRow,SettingRows,TemplateOption,CourtOption,TemplateUsedRow,BlockParts}`, `rounds/ui/{RoundCardFrame,GroupRoundRow,NotesEntryRow}`, `profile/ui/MatchRow` (tira o `android_ripple`), `notifications/ui/NotificationRow`, `draw/ui/{PlayerChip,DrawFooter}`, `lineup/ui/LineupChipButton`, `court/ui/{CenterStrip,MenuRow,PickRow,ExitList}`, `summary/mvp-vote/ui/BallotRow`. Se passar de ~1.500 linhas, dividir em S2a (`src/ui`) e S2b (telas).

8. WHILE o dedo está sobre um botão, chip, botão de ícone, pílula ou segmento THEN o sistema SHALL desenhá-lo com `scale` 0,97.
9. WHILE o dedo está sobre um cartão (`GroupCard`, cartão de rodada, `TemplateOption`, `CourtOption`) THEN o sistema SHALL desenhá-lo com `scale` 0,98.
10. WHILE o dedo está sobre uma linha de lista de largura total THEN o sistema SHALL pintar o fundo com `night` a 0,06 e SHALL NOT mudar a escala.
11. The aba ativa SHALL trocar sem animação (já é assim, e o teste garante).
12. The zona de pontuação da quadra (`TeamZone`) SHALL ficar sem escala (decidido na S3 pela medida da B2).
13. The fundo de toque SHALL manter o texto da linha em AA (teste em `contrast.ts`).

### S3: movimento fora da thread JS e "remover animações" no app todo

**Arquivos:** `features/court/ui/SetPointTag.tsx`, `features/court/court.data.ts`, `features/court/ui/ActiveCourtBar.tsx`, `features/court/hooks/use-reduced-motion.ts` → `src/ui/use-reduced-motion.ts`, `src/app/_layout.tsx`, medição em `features/court` (teste de desempenho ou log de desenvolvimento).

14. WHILE a etiqueta "Set point" está visível e "remover animações" está desligado THEN o sistema SHALL pulsar a camada amarela clara com opacidade 0 → 1 → 0 em 1.100 ms por ciclo, com `useNativeDriver: true`.
15. IF "remover animações" está ligado THEN o sistema SHALL mostrar a etiqueta e o ponto EM QUADRA parados.
16. WHILE a faixa EM QUADRA está visível THEN o sistema SHALL pulsar o ponto com opacidade 1 → 0,35 → 1 em 1.400 ms (`Inicio.dc.html:89`), na thread nativa.
17. WHEN "remover animações" está ligado THEN o sistema SHALL trocar de tela com `animation: "fade"`; desligado, com o padrão da plataforma.
18. WHEN se marcam 50 pontos na quadra de exemplo no emulador THEN o sistema SHALL registrar o p95 do toque até o placar novo. IF o p95 passar de 100 ms THEN a zona SHALL ganhar uma camada de opacidade 0,06 enquanto o dedo está nela, sem transição.

### S4: folhas que aparecem no lugar e saem mais rápido

**Arquivos:** `src/ui/BottomSheet.tsx`, `src/ui/sheet-motion.ts` (new, função pura dos valores de entrada e saída) + teste, `features/draw/ui/PreGameLineup.tsx`; conferir `features/court/ui/SheetPanel.tsx` e `RefusedPointsSheet.tsx` (se usarem `Modal` com slide, mesma regra).

19. WHEN uma `BottomSheet` abre THEN o sistema SHALL mostrar o escurecido em fade no lugar e SHALL subir a folha de `translateY` 100% a 0 em 300 ms com `bezier(0.32, 0.72, 0, 1)`.
20. WHEN uma `BottomSheet` fecha (voltar, toque fora, "Fechar") THEN o sistema SHALL descer a folha em 200 ms com `bezier(0.23, 1, 0.32, 1)`, só depois desmontar e chamar `onClose` uma vez.
21. IF "remover animações" está ligado THEN a folha SHALL só aparecer e sumir em fade, sem deslocamento.
22. WHEN a folha é fechada no meio da entrada THEN o sistema SHALL sair a partir da posição em que ela estava, sem salto.
23. The animação da folha SHALL usar só `transform` e `opacity`, com `useNativeDriver: true` (ou Reanimated, se Q1 = sim).

### S5: telas aguentam dados de pior caso

**Arquivos:** `features/draw/ui/{DrawFooter,PlayerChip}.tsx`, `features/match-stats/ui/MatchStatsParts.tsx` + teste, `src/ui/Screen.tsx` (só se Q6 = sim), tela de fim de partida da quadra com o aparelho deitado (conferir `design/mvp/FimPartida.dc.html`), massa de pior caso em `docs/operacao/teste-no-emulador.md` e no script de massa que ele cita.

24. WHEN o rodapé do Sorteio tem 360 dp ou mais de largura e fonte 1,0 THEN o sistema SHALL mostrar "Trocar", "Travar dupla" e "Sortear de novo" em 1 linha cada, com 48 de altura (`Sorteio.dc.html:105-106`).
25. IF os três rótulos não cabem em 1 linha nem a 0,8 da fonte THEN o sistema SHALL pôr os botões em 2 linhas (2 + 1), sem rótulo cortado.
26. WHEN uma linha de estatística tem número mais largo que 60% da linha THEN o sistema SHALL descer o número inteiro para baixo do rótulo, alinhado à direita, sem quebrar o rótulo palavra por palavra.
27. The linhas de estatística não tocáveis SHALL ter espaçamento vertical `spacing.s` (se a pergunta A3 confirmar que o piso de 44 não é do leitor de tela).
28. WHEN um apelido de 20 caracteres aparece num `PlayerChip` THEN o sistema SHALL quebrá-lo em até 2 linhas e SHALL manter a nota inteira à direita.
29. WHILE há conteúdo rolando por baixo do rodapé fixo THEN a `Screen` SHALL mostrar uma linha fina `borderDivider` no topo do rodapé; sem nada por baixo, sem linha (só se Q6 = sim).
30. WHEN o fim da partida aparece com o aparelho deitado THEN o sistema SHALL mostrar as duas ações inteiras sem rolar.
31. The massa do emulador SHALL ter um conjunto de pior caso: grupo de 60 caracteres, apelidos de 20 e de 1 letra, jogador com 1 partida e 0 vitórias, 1 rodada, 12 na fila.

### S6 (só com o "sim" do Gabriel): Reanimated, vibração de passo, MVP e piso de fonte

Cada item é independente e entra só com a resposta correspondente. Q1 = sim exige AAB novo (não vai
por EAS Update).

32. WHERE Q1 = sim, WHILE o dedo está num `PressableScale` THEN a escala SHALL ir a 0,97 em 120 ms `cubic-bezier(0.23, 1, 0.32, 1)` e voltar no mesmo tempo, interrompível.
33. WHERE Q2 = sim, WHEN um stepper ou um controle segmentado muda de valor pelo toque THEN o sistema SHALL chamar `SelectionFeedback.select()` uma vez, no mesmo `onPress`; nunca em botão comum.
34. WHERE Q5 = sim, WHEN o cartão do MVP aparece pela 1ª vez no Resumo THEN o sistema SHALL animá-lo de `scale` 0,96 e opacidade 0 até 1 em 300 ms `bezier(0.23, 1, 0.32, 1)`, uma vez; com "remover animações", só opacidade em 200 ms.
35. WHERE Q4 = sim, the tokens SHALL nunca dar fonte abaixo de 11 dp nas larguras 320, 390 e 480, com fonte 1,0 e 1,3.

## Como conferir no emulador (por fatia, só as telas mexidas)

- Toque (S1, S2): `adb shell screenrecord --time-limit 5 /sdcard/t.mp4` segurando o botão; conferir o
  quadro com a escala. Testar arrastar o dedo para fora e voltar (o toque continua valendo até `spacing.l`).
- Câmera lenta (skill: "slow motion testing"): Opções do desenvolvedor → "Escala de duração do
  animador" 10x para S3 e S4; conferir que o escurecido não desliza e que a folha sai mais rápido do
  que entra.
- Remover animações (S3, S4): Acessibilidade → "Remover animações"; folha só em fade, "Set point" e ponto
  EM QUADRA parados, troca de tela em fade.
- Pior caso (S1, S5): massa de pior caso (critério 31), com capturas da aba Eu, do Resumo, do Sorteio
  e da Partida em 1080x2400 e num AVD de 320 dp, com fonte 1,0 e 1,3.
- Desempenho (S3, critério 18): build de release no emulador mais lento disponível; o "parece certo"
  da vibração e do toque na quadra fica para a rodada no celular por cabo (`CLAUDE.md`, item 5).

## Out of scope

| Excluded | Why |
| --- | --- |
| Sobreposição dos jogadores na quadra | tarefa R107 |
| Arrastar para fechar as folhas | precisa de `react-native-gesture-handler` (Q1); voltar e tocar fora já fecham |
| Animação de rotação dos jogadores | 100+ por partida, área da R107 |
| Página web `/r` e `/c` (skill mobile-native) | não lida nesta análise; tarefa curta à parte |
| Trocar fontes ou tracking dos títulos | o canvas não pede; Barlow condensada já é fechada |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Toque sem dependência nova | `Pressable` com `({ pressed })`, troca imediata | vai por EAS Update; a skill aceita "under 150ms, or nothing" | n |
| Folha com `Animated` do núcleo | `useNativeDriver: true`, só `transform`/`opacity` | sem gesto, o núcleo nativo basta; o Reanimated fica para a Q1 | n |
| Plural sem `Intl.PluralRules` | `amount === 1` | pt-BR do CLDR põe 0 no singular | n |

**Open questions:**

- **Q1 (blocks S6, open para o resto)** Adotar `react-native-reanimated` 4 (e `react-native-gesture-handler`)? É dependência nativa: exige AAB novo e revisão da Play, sem EAS Update. Opções: 1) agora não, S1 a S5 com o núcleo do RN, reavaliar depois do piloto; 2) só o Reanimated (transições de 120 ms, entrada do MVP); 3) Reanimated + gesture-handler (também arrastar para fechar as folhas). **Recomendo 1.**
- **Q2 (blocks critério 33)** Vibração fora da quadra: 1) só na quadra, como hoje; 2) também no passo de steppers e controles segmentados; 3) em todo botão. **Recomendo 2** (a skill pede pouca vibração; a opção 3 faz o usuário desligar).
- **Q3 (blocks S2, open para S1)** Aparência de toque que o canvas não desenha: 1) escala 0,97/0,98 e fundo nas linhas; 2) só opacidade 0,7 (estilo antigo do iOS); 3) nada. **Recomendo 1.**
- **Q4 (blocks critério 35)** Piso de fonte de 11 dp em telas estreitas (ADR que emenda `frontend.md` §2): 1) sim; 2) não. **Recomendo 1.**
- **Q5 (blocks critério 34)** Entrada do cartão do MVP no Resumo (o único "encanto"): 1) sim, discreta; 2) não. **Recomendo 1, prioridade baixa.**
- **Q6 (blocks critério 29)** Linha fina acima do rodapé fixo quando há conteúdo por baixo (o canvas não desenha): 1) sim; 2) não. **Recomendo 1.**

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| Controles sem estado de toque (canvas estático) | escala ou fundo enquanto o dedo está | n - Q3 |
| Rodapé sem linha | linha fina só com conteúdo por baixo | n - Q6 |

As fatias S3 e S5 (critérios 14, 16 e 24) **voltam** ao canvas (pisca de 1,1 s, ponto EM QUADRA e
botões do Sorteio em 1 linha), então não são diferença.

## Security

Não é sensível: não toca em login, tokens, pagamento, upload, QR nem dado pessoal. A massa de pior
caso usa só nomes inventados. Fica com o `revisor`, sem o `revisor-seguranca`.

## Sources

- Pedido do Gabriel (`request.md`) - binding - o que revisar.
- Parecer `review.md` (este diretório) - achados com arquivo e linha.
- `design/mvp/QuadraNoite.dc.html:15-17`, `Inicio.dc.html:16-17, 89`, `Sorteio.dc.html:105-106`, `QuadraSol.dc.html:25` - binding - movimento e medidas.
- Capturas do emulador (rascunho da sessão de 02/12, não versionadas) - binding como estado atual, não como alvo.
- Skills de Emil Kowalski (github.com/emilkowalski/skills) - non-binding - consulta; `frontend.md` e `design/mvp` prevalecem.
