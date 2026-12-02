# R109 - Bloco próprio "Estatísticas" nos ajustes do grupo

**Approved**: Gabriel, 02/12/2026: "segue" (Q1 a Q4 com as recomendações) e "na Q5 pode ligar a marcação de estatisticas em todos os grupos pre prontos".
**Settled mid-build:** none
**Review:** <written when the review is sent>
**Fix pass:** <written when the fix pass is made>

> **Depende do Gabriel:** as perguntas Q1 a Q5 (fim deste arquivo) são de produto. Q1 (sair do bloco "MVP do dia", diferença da tela 18) é `blocks`: o próprio pedido aponta para ela, mas a diferença da fonte só vale com a confirmação dele. Com o Gabriel fora, segue com as recomendações e registra em `docs/estado/perguntas.md` (CLAUDE.md, híbrido).

## Problem

Na tela 18 ("Como jogamos"), a opção que liga a marcação de estatísticas por jogador ("Ponto individual", `mvp.individualPoints`) e a obrigatoriedade ("Todo ponto precisa de autor", `mvp.individualPointsRequired`) são as duas últimas linhas do bloco "MVP do dia", o último da tela. O Gabriel, que pediu a opção, não a encontrou: "onde ficou a opção?" e "acho que ta muito escondido". Não há texto que diga o que a opção faz.

Pior: o bloco "MVP do dia" tem interruptor no cabeçalho (`mvp.enabled`) e esconde as linhas quando está desligado, mas a quadra (`createCachedCourtRoundSettings`, `useCourtAttribution`, `useAuthorRequired`) e o servidor (`SummaryRules.IndividualPoints`, `MatchStatsRules`) leem `mvp.individualPoints` **sem olhar `mvp.enabled`**. Um grupo que ligou "Ponto individual" e depois desligou o MVP continua com o "De quem foi?" a cada ponto, sem nenhum interruptor visível para desligar. E um grupo sem MVP não consegue ligar a marcação.

Evidência: só as duas frases do Gabriel (request.md) e a leitura do código acima.

Quando isto sair: o admin vê, logo abaixo de "Jogo", um bloco "Estatísticas" com interruptor no cabeçalho e uma explicação de uma ou duas linhas, que liga e desliga a marcação de quem fez cada ponto, com ou sem MVP do dia.

## Shape

Reusa o mesmo caminho de ajuste (`mvp.individualPoints` e `mvp.individualPointsRequired`), o mesmo fluxo de salvar ajustes da tela 18, o mesmo `BlockFrame`/`BlockHeader`/`HelpLine` e o padrão `enabledPath` que o bloco "Mensalistas" já usa (R101): é um bloco **só de layout**, sem campo novo no catálogo. As regras que mudam o que o usuário vê (ordem dos blocos, qual leaf o cabeçalho escreve, quando a linha "Todo ponto precisa de autor" aparece) ficam em `features/groups/model/settings-layout.ts`, coberto pelo Vitest de `group-settings.test.ts`.

1. admin abre a tela 18 -> `GroupSettingsScreen` (exists) - percorre `SETTINGS_SCREEN` e desenha um `SettingsBlockView` por bloco
2. `settings-layout.ts` (exists) - ganha o `LayoutBlock` `"stats"`, depois de `"scoring"`, com `enabledPath: "mvp.individualPoints"` e a linha `mvp.individualPointsRequired` (visível com o cabeçalho ligado); o bloco `"mvp"` perde essas duas linhas
3. `SettingsBlockView` (exists) - desenha título, legenda e a linha de ajuda do bloco `"stats"`; a ajuda aparece **ligado ou desligado**
4. toque no interruptor -> `onLeafChange("mvp.individualPoints", v)` (exists) - o mesmo fluxo de salvar de hoje leva o valor à API
5. out: o documento do grupo com `mvp.individualPoints`; a quadra (`cached-court-round-settings.ts`, exists) lê o valor da rodada como hoje

```mermaid
sequenceDiagram
    participant S as GroupSettingsScreen
    participant L as settings-layout (SETTINGS_SCREEN)
    participant B as SettingsBlockView
    participant API as ajustes do grupo (API)
    participant Q as Quadra (cached-court-round-settings)
    S->>L: 1. blocos em ordem
    L-->>B: 2. bloco "stats" (enabledPath mvp.individualPoints)
    B->>B: 3. título, legenda, ajuda, linha "Todo ponto precisa de autor"
    B->>API: 4. mvp.individualPoints = true/false
    API-->>Q: 5. rodada resolvida com mvp.individualPoints
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | nada: `mvp.individualPoints` continua significando "o placar pergunta 'De quem foi?'". Só a tela deixa de prendê-lo ao `mvp.enabled`, como já fazem a quadra e o servidor |
| stored data | nada a migrar: mesmo caminho, mesmo valor nos grupos existentes |
| readers | tela 18 (muda); quadra, resumo da rodada, estatísticas da partida, projeções (não mudam: já leem o caminho sem olhar `mvp.enabled`) |
| tela 04a (criar grupo do zero) | não muda (Out of scope, Q4) |

```mermaid
erDiagram
    GroupSettings ||--|| MvpSettings : "mvp.*"
    MvpSettings ||--o{ RoundSettings : "herdado pela rodada"
```

New: nothing - só leitura e escrita de leaves que já existem.

## Surface

None - nothing consumed outside. A rota de ajustes, o catálogo (`settings-catalog.json`), o OpenAPI e o `schema.ts` gerado não mudam.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| nenhuma | o bloco é uma entrada de `SETTINGS_SCREEN`; trocar de lugar ou voltar é um refactor de uma lista | mover para um caminho novo `stats.individualPoints` (bloco do catálogo): exigiria catálogo TS e C#, `SettingsBlock`, OpenAPI e `schema.ts`, migração EF dos documentos dos grupos e das rodadas, golden `settings-resolver.json`, `round-summary.json`, `match-stats.json`, chave da projeção (regra 27 de `estatisticas.md` cita `mvp.*`), `ProjectionKeysTests`, DevSeed, e app antigo sem atualização gravando o caminho velho. Mesmo resultado para o usuário, custo e risco muito maiores |

- Nothing else in this change is hard to reverse

## Criteria

### S1: o admin encontra "Estatísticas" abaixo de "Jogo", entende e liga (P1)

Uma fatia só: layout, textos, ajuda e testes, conferida no emulador.

**Acceptance Criteria**

1. The app SHALL list the blocks of screen 18 in this order: `attendance`, `regulars`, `scoring`, `stats`, `queue`, `draw`, `rotation`, `mvp`.
2. The block `stats` SHALL have the header switch on `mvp.individualPoints`, the title "Estatísticas" and the caption "quem fez cada ponto", and SHALL NOT be an accordion (sempre aberto, como "Fila").
3. The block `stats` SHALL show, under the header, the help line "Depois de cada ponto, o placar pergunta quem fez e como. Assim cada um vê de onde vieram seus pontos." **with the switch on and off**.
   - desligado → cabeçalho + ajuda, sem linhas; ligado → cabeçalho + linha "Todo ponto precisa de autor" + ajuda
4. WHILE `mvp.individualPoints` is on the block `stats` SHALL show the row "Todo ponto precisa de autor" (`mvp.individualPointsRequired`); WHILE off it SHALL hide it.
5. The block `mvp` SHALL show only "Pelos dados do placar" e "Votação da galera"; each of `mvp.individualPoints` and `mvp.individualPointsRequired` SHALL appear exactly once in `SETTINGS_SCREEN` (o primeiro como `enabledPath`, o segundo como linha).
6. WHILE `mvp.enabled` is off the block `stats` SHALL still show its switch with the stored value of `mvp.individualPoints`.
   - strong case: `mvp.enabled=false`, `mvp.individualPoints=true` → bloco MVP só com o cabeçalho desligado; bloco Estatísticas com o interruptor **ligado** e a linha "Todo ponto precisa de autor" visível
7. WHEN an admin or co-admin turns the `stats` switch THEN the app SHALL write `mvp.individualPoints` with the new value through the same save flow the other switches of screen 18 use (same patch, same offline message "Sem conexão. A mudança não foi salva." and the previous value kept on failure), and the switch SHALL show the new value.
8. WHILE the viewer cannot edit (not admin nor co-admin) the `stats` switch and row SHALL be disabled, and the help line SHALL still show.
9. WHEN `mvp.individualPoints` is turned off THEN `mvp.individualPointsRequired` SHALL keep its stored value (a quadra já ignora o obrigatório sem o individual: `individualPoints && individualPointsRequired`).
10. The "Pro" badge in the block `stats` SHALL follow Q3 (recomendação: nenhum selo no cabeçalho nem na linha durante o piloto, sem mudar o catálogo).
11. The texts "Estatísticas", "quem fez cada ponto" and the help line SHALL live in `apps/mobile/src/strings/settings.pt-BR.ts` (`blocks.stats` e `statsHelp`); the header switch SHALL have a touch target ≥ 44 and the accessible label "Estatísticas".
12. The change SHALL touch no file under `packages/match-engine/src/settings/`, `packages/match-engine/golden/`, `apps/api/` nor `apps/mobile/src/api/generated/`.

Arquivos: `apps/mobile/src/features/groups/model/settings-layout.ts`, `apps/mobile/src/features/groups/ui/SettingsBlockView.tsx` (ajuda do bloco `stats` fora do `showRows`; seguir `react-composition-patterns`, sem prop booleana de modo), `apps/mobile/src/strings/settings.pt-BR.ts`, `apps/mobile/src/features/groups/model/group-settings.test.ts` (ordem dos blocos na linha ~294, teste R105 da linha ~243 que hoje procura no bloco `mvp`, novos casos 4 a 6 e 9), `create-group-screens.test.ts` só se quebrar; `BlockParts.tsx` só se Q3 pedir selo no cabeçalho. Atualizar `docs/dominio/configuracao.md` (onde a tela mostra os leaves `mvp.individualPoints*`). Tela conferida no emulador: tela 18 com MVP ligado e desligado, Estatísticas ligado e desligado, como admin e como jogador.

Padrões do app (`docs/padroes/frontend.md`): registro único mantido (o bloco lê o documento de `visibleSettings`, nada copiado); layout com os tokens existentes; sem estado novo com transições (nenhum reducer novo).

## Out of scope

| Excluded | Why |
| --- | --- |
| Caminho novo `stats.*` no catálogo | Mesmo resultado para o usuário; ver Landing |
| Card "Estatísticas" na tela 04a (criar grupo do zero) e aviso na primeira rodada | Q4: recomendação é deixar para depois; `CustomBlock` hoje é tipado como bloco do catálogo |
| Ligar a marcação por padrão nos modelos prontos | Q5 respondida: sim, nos 4 modelos prontos (catálogo e golden; desenvolvedor Opus por mexer no match-engine) |
| Tela da quadra, "De quem foi?", resumo e estatísticas | Não mudam |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Bloco visível com "Jogo" desligado | sempre visível, como os outros blocos | sem placar ninguém é perguntado; esconder seria regra nova | n |
| "MVP pelos dados do placar" depende da marcação | não depende: o MVP pelos dados usa o saldo (`plusMinus`), e a regra 16 de `estatisticas.md` só zera `pointsByKind` | nenhum aviso ou vínculo entre os dois blocos | n |
| Nome do campo `mvp.individualPoints` em `fields` | continua "Ponto individual" (a tela 18 passa a mostrar o título do bloco) | nenhum outro lugar muda de texto | n |

**Open questions:**

- Q1 (`blocks`; diferença da tela 18) Tirar "Ponto individual" do "MVP do dia" para um bloco próprio "Estatísticas" logo abaixo de "Jogo", com interruptor no cabeçalho e ajuda sempre visível; ou deixar no MVP só com a ajuda; ou bloco próprio no topo da tela, antes de "Presença e vagas". Recomendação: o primeiro.
- Q2 (`open`) Textos: título "Estatísticas", legenda "quem fez cada ponto", ajuda "Depois de cada ponto, o placar pergunta quem fez e como. Assim cada um vê de onde vieram seus pontos."; ou título "Marcar quem fez cada ponto" sem legenda. Recomendação: o primeiro.
- Q3 (`open`) Selo "Pro": sem selo no piloto (pergunta 307, tudo grátis; o catálogo continua com `pro: true` para depois); ou manter o selo como hoje. Recomendação: sem selo.
- Q4 (`open`) Atalho em outro lugar: nenhum agora; card "Estatísticas" na tela 04a (criar grupo do zero); aviso na primeira rodada. Recomendação: nenhum agora (o bloco novo resolve o "escondido"; 04a vira tarefa à parte se ele quiser).
- Q5 (`answered`, Gabriel 02/12/2026, literal: "na Q5 pode ligar a marcação de estatisticas em todos os grupos pre prontos") `mvp.individualPoints` = true (opcional, `individualPointsRequired` segue false) nos modelos prontos pelada, racha-organizado, treino e areia-rei-da-quadra (`settings-catalog.json`, fonte única TS e C#; golden do resolver atualizado). "do-zero" fica desligado. Só grupos novos; os existentes não mudam.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `AjustesGrupo.dc.html`: "Ponto individual" com selo Pro como última linha do bloco "MVP do dia" | bloco próprio "Estatísticas" entre "Jogo" e "Fila", interruptor no cabeçalho, legenda, ajuda e (com ele ligado) "Todo ponto precisa de autor"; sem selo Pro se Q3 for aceita | n - AD-014 (proposto, aguarda Q1) |

## Sources

- `design/mvp/AjustesGrupo.dc.html` - binding - tela 18; ordem dos blocos e o padrão de bloco com interruptor no cabeçalho e legenda ("Fila", "Rotação")
- `docs/dominio/estatisticas.md` regras 16, 41, 44 - binding - o que a marcação muda (só `pointsByKind` e "De onde vieram os pontos"; saldo e MVP pelos dados não mudam)
- `.specs/STATE.md` AD-013 - binding - "Todo ponto precisa de autor" só na tela 18
- `docs/estado/perguntas.md` 307, 314 - grátis no piloto (recomendação); obrigatório abaixo do individual, visível só com ele ligado
