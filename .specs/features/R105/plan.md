# R105 · Estatísticas do jogador, dados gerais da partida e "De quem foi?" obrigatório

**Approved**: Gabriel, 01/12/2026: "Aprovo com as recomendações" (perguntas 306 a 319 com a recomendação do analista).
**Settled mid-build:** S1: a chave do app é `["me", "matches"]` sem ano, como a dos números (o app nunca manda `year`); a linha da S1 ainda não abre a "Partida" (o toque e a seta entram com a S2b, que cria a tela). S2a: `getMatchStats` devolve `null` para partida aberta ou de outra sessão; `sets` só com set que teve rali; `rotations` em ordem crescente de `index` (lista vazia com rotação ligada e nenhum rali); o motor já calcula a linha de cada membro (`members[]`: `memberId`, `side`, `onCourt`, `plusMinus`, `serves`, `servePointsWon`, `pointsByKind`), e a S2b filtra o `me`; no C#, `MatchStatsRules.GetMatchStats(timeline, matchId, individualPoints)` (regras 37 a 42 de `estatisticas.md`). S2b: `ICourtSessionResults.DescribeMatchAsync` devolve `MatchStatsResult?` (nulo = snapshot ocupado, 503) com `Match` nulo para partida aberta ou de outro stream; rodada sem quadra também é 404 `stats.match-not-found`; `me` vai sem `memberId`; a chave do app é `["groups", g, "rounds", r, "matches", m]`, persistida e marcada velha junto com o resumo da rodada; data e grupo do cabeçalho vêm de `["me", "matches"]` (registro único); "Você nesta partida" (S3) entra entre o placar e os times (regras 43 e 44 de `estatisticas.md`). S3: a tendência é calculada no app a partir de `/v1/me/matches` (últimas 5 rodadas distintas do ano corrente), então `GET /v1/me/stats` não ganha `trend`; o cartão e a tendência estão na regra 45 de `estatisticas.md`; a linha "Seus pontos" mostra só Ataques, Bloqueios e Aces, como no critério 21 (sem "Outros").
**Review:** pendente
**Fix pass:** pendente

> **Decisões do Gabriel que os docs não cobrem:** perguntas 306 a 319 (fim deste arquivo e `docs/estado/perguntas.md`). Nenhuma trava a S1. A 306, 308 e 309 travam a S5; a 314 a 317 travam a S6 (a 314 é uma diferença da tela 18 desenhada e a 316 tira o "Pular" da tela 31 no modo obrigatório).
> **Fatos e restrições do Gabriel (01/12/2026):** o "De quem foi?" já existe ("a gente já marca isso. Já existe isso no placar"); a R105 sai **por EAS Update** no build da Play atual, sem dependência nativa nova nem mudança de `app.json` ou plugin (critério 51).

## Problem

Hoje, na aba Eu, o jogador só vê seis somas da temporada (partidas, vitórias, saldo, maior sequência, vezes MVP, rodadas) e a mesma linha por grupo. Ele não vê nenhuma partida isolada (quando foi, placar, se estava em quadra, o próprio saldo), não vê como os times jogaram (sets, sequências de pontos, saque e recepção, de onde vieram os pontos) e não recebe nenhuma leitura do que faz bem. O motor já calcula muito mais do que mostra: saldo por partida, quem estava em quadra e quem sacava em cada rali, a rotação de cada time e, quando o grupo usa "De quem foi?", os pontos de cada um por tipo e os erros do adversário. Esses números morrem no replay ou ficam guardados sem tela. Além disso, o "De quem foi?" é sempre opcional ("Pular", toque fora, o próximo ponto fecha), então num grupo que quer estatística individual muitos pontos ficam sem autor e os números por tipo não dizem nada. Evidência: os pedidos do Gabriel de 01/12/2026 (`request.md`); nenhuma métrica de uso.

Quando isto sair: o jogador abre a aba Eu, vê suas partidas da temporada uma a uma, toca numa e vê os dados gerais dela e o que ele fez nela, acompanha a tendência das últimas rodadas e lê até 3 pontos fortes calculados dos dados, com amostra e cobertura mínimas e frase que não exagera. O grupo que quiser pode tornar o "De quem foi?" obrigatório na quadra.

## O que os dados já gravados permitem (verificado no código)

| Dado | Onde está hoje | Uso aqui |
| --- | --- | --- |
| Partidas terminadas: vencedor, `teams`, `onCourt`, pontos por lado | `SessionSummary.FinishedMatches` no jsonb de `stats.round_projections` | histórico (S1) |
| Saldo +/− do membro por rodada | `PlayerSummary.PlusMinus`, `round_member_stats` | totais, tendência |
| Saldo por partida do membro | só no replay (`MatchTallies.CourtBalancesByMatch`) | S2a, S4 |
| Time que sacava antes de cada ponto, sets, ordem dos ralis | só no replay (`CurrentSet.ServingTeam`) | S2a |
| Sacador individual | vaga 1 do time que saca, **só com rotação ligada** | S2a, S4 |
| Rotação de cada time por rali | `match.Rotations` (nulo com rotação desligada, areia) | S2a |
| Pontos do membro por tipo (`attack`, `block`, `ace`, `other`) | `PlayerSummary.PointsByKind` no jsonb, **zerado com "Pontos individuais" desligado na rodada** (ADR 0071) | S3, S5 |
| Erros do adversário (`opponent-error`) e pontos sem atribuição | resolvidos no replay (`PointAttributionResolver`), **não projetados** | S2a (time), S4 (cobertura) |

Não dá para calcular: recepção, defesa ou erro individual; qualquer número de partida aberta; sacador com rotação desligada.

## Shape

Reusa o replay do stream da quadra (`ICourtSessionResults`, snapshot da ADR 0081), o `PointAttributionResolver` (ADR 0031), as projeções por rodada do `Stats` (ADR 0071, "correção recalcula tudo"), a leitura da temporada (`GET /v1/me/stats`), a configuração herdada grupo → rodada (`configuracao.md`) e a folha `AttributionSheet` da quadra; nada novo é capturado nem gravado no stream. As regras que mudam um resultado rodam em funções puras: as do vôlei no `match-engine` (TS) e no porte C# do `Matches`, com **golden compartilhado**; somas, tendência e pontos fortes no `Stats` (C#, xUnit); a obrigatoriedade da folha num reducer puro do app; o app só formata.

1. App, aba Eu → `GET /v1/me/matches?year=` (new) no `Stats` (exists) — lê os grupos da pessoa (`IUserMemberships`, exists) e as rodadas frescas (`StatsProjector.GetGroupAsync`, exists); uma linha por partida terminada em que o membro estava em `teams`.
2. `StatsProjector` (exists) — reconstrói só as rodadas com chave velha; com a S4, `ProjectionVersion` 2 (door 3) refaz cada rodada uma vez na primeira leitura.
3. App, toque numa partida → `GET /v1/groups/{groupId}/rounds/{roundId}/matches/{matchId}/stats` (new) no `Stats`, atrás do `StatsAccessFilter` (`ViewGroup`, exists) — chama `ICourtSessionResults.DescribeMatchAsync` (door 1).
4. `Matches` (exists) — replay do snapshot; `MatchStatsRules` (new, porte de `stats/match-stats.ts`, new) calcula sets, evolução, maior sequência, saque e recepção, rotação, pontos por tipo por lado e a linha de cada membro; nada é gravado.
5. `Stats` — devolve os dois times e só a linha `me` (pergunta 310); na S5, `StrengthRules` (new) escolhe até 3 pontos fortes.
6. out: JSON `no-store`; o app guarda no cache do TanStack Query e mostra.
7. S6: Admin ou Co-admin muda `mvp.individualPointsRequired` na tela 18 → `PATCH` de configuração do grupo (exists, door 5) → a quadra lê a configuração resolvida da rodada ao começar a partida (exists) → `attribution-sheet.reducer` (new) decide se a folha pode fechar; a resposta grava o `PointAttributed` de hoje.

```mermaid
sequenceDiagram
    participant App as App (aba Eu / quadra)
    participant St as Stats (rotas + StatsProjector)
    participant Mt as Matches (ICourtSessionResults)
    participant Gr as Groups (configuração)
    App->>St: 1. GET /v1/me/matches?year=2026
    St->>Mt: 2. rodadas velhas: SummarizeAsync (replay)
    Mt-->>St: 2. SessionSummary (cache)
    St-->>App: 1. partidas da temporada
    App->>St: 3. GET .../matches/{matchId}/stats
    St->>Mt: 4. DescribeMatchAsync (snapshot)
    Mt-->>St: 4. MatchStats
    St-->>App: 5. times + "você nesta partida"
    App->>St: 6. GET /v1/me/stats (tendência, pontos fortes)
    App->>Gr: 7. PATCH configuração (individualPointsRequired)
```

```mermaid
stateDiagram-v2
    [*] --> Fechada
    Fechada --> Aberta : ponto marcado com a regra da partida ligada
    Aberta --> Aberta : fechar sem resposta (toque fora, X, voltar) / mostra aviso
    Aberta --> Aberta : toque nos primeiros 700 ms / ignorado
    Aberta --> TipoEscolhido : escolhe ataque, bloqueio, ace ou outro
    TipoEscolhido --> Fechada : escolhe o autor / grava PointAttributed
    Aberta --> Fechada : Erro do adversário / grava PointAttributed sem autor
    Aberta --> Fechada : Desfazer ponto / grava RevertedTo
    TipoEscolhido --> Aberta : troca o tipo
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domínio | `SessionSummary.FinishedMatches[]` ganha `members[]` (`memberId`, `onCourt`, `plusMinus`); `PlayerSummary` ganha `serves`, `servePointsWon`, `teamPointsOnCourt`, `attributedTeamPointsOnCourt` (S4). Quem lê hoje: `StatsProjector`, `PlayerTotals`, `RoundSummaryReport`, `StatsExportSection`, `MvpByStats`, golden `round-summary.json` (TS e C#) |
| domínio (S6) | "De quem foi?" deixa de ser sempre opcional: com a regra ligada, "Sem resposta, sem evento" e "o próximo ponto fecha" (`placar.md`, `decisoes.md`) não valem para a partida; quem lê: `AttributionSheet`, a tela da quadra, `court-guard.reducer` |
| dado guardado | `stats.round_projections.summary`: migra na leitura pela subida de `ProjectionVersion`; `round_member_stats` ganha 4 colunas inteiras com padrão 0 (S4); configuração do grupo e da rodada ganha a chave `mvp.individualPointsRequired` (ausente = `false`, nada a migrar) |
| leitores | aba Eu (S1, S3, S5); tela "Partida" (S2b, S3); exportação (critério 25); `GET .../summary` sem mudança de forma (critério 26); tela 18 e criar rodada (20) mostram o ajuste novo (S6); página web da rodada não mostra ajustes (nada a fazer) |

```mermaid
erDiagram
    COURT_SESSION ||--|| ROUND_PROJECTION : "replay gera"
    ROUND_PROJECTION ||--o{ ROUND_MEMBER_STATS : "tem, por membro"
    ROUND_PROJECTION ||--|{ FINISHED_MATCH : "summary jsonb guarda"
    FINISHED_MATCH ||--o{ MEMBER_MATCH_LINE : "saldo por membro (S4)"
    GROUP_SETTINGS ||--o{ ROUND_SETTINGS : "herda individualPointsRequired"
```

New: `MEMBER_MATCH_LINE` no jsonb; 4 colunas em `round_member_stats`; chave de configuração nova. One-way constraints: forma do resumo no golden (door 2), `ProjectionVersion` 2 e colunas (door 3), nome da chave (door 5).

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `GET /v1/me/matches` | `year` opcional (2000 a 2100; sem ele, o ano corrente em `America/Sao_Paulo`) | `{ year, matches: [{ groupId, groupName\|null, roundId, matchId, startsAt, localDate, side, pointsFor, pointsAgainst, result: "win"\|"loss"\|"undecided", onCourt, plusMinus\|null (null até a S4), canOpen }] }`, mais recente primeiro | 200; 400 `stats.year-invalid`; 401 sem token | só a pessoa do token (lista fechada do guarda `/v1/me/*`) |
| `GET /v1/groups/{groupId}/rounds/{roundId}/matches/{matchId}/stats` | ids na rota | `{ matchId, roundId, modality, winner, individualPoints, sets: [{ pointsA, pointsB, rallies: ["a"\|"b", ...] }], teams: { a, b } com `points`, `longestRun`, `serve: { rallies, won }`, `reception: { rallies, won }`, `rotations: [{ index, rallies, won }] \| null`, `pointsByKind: { attack, block, ace, other, opponentError, unattributed } \| null`, `me: { side, onCourt, plusMinus, serves\|null, servePointsWon\|null, pointsByKind\|null } \| null` }` | 200; 404 `sessions.round-not-found`; 404 `stats.match-not-found`; 503 `matches.court-busy`; não-membro: o mesmo do `GET .../summary` | membro ativo (`ViewGroup`); `court-sync`; `no-store` |
| `GET /v1/me/stats` (muda) | igual | + `strengths: [{ kind, numerator, denominator, reference\|null, groupId\|null, partnerMemberId\|null }]` (S5) | igual | igual |
| Configuração do grupo e da rodada (muda, rotas existentes) | + `mvp.individualPointsRequired: bool` | + o mesmo campo, resolvido | como hoje (400 de validação, 403 sem `ManageSettings`) | Admin e Co-admin, como hoje |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. `ICourtSessionResults.DescribeMatchAsync(CourtStreamHead head, SummaryRules rules, Guid matchId, CancellationToken)` → `MatchStatsResult?`, calculado no `Matches`, nunca gravado (`null` = snapshot ocupado) | só ids e inteiros | Guardar os ralis de cada partida no `Stats`: duplicaria o stream (registro único) |
| 2. Golden novo `packages/match-engine/golden/match-stats.json` e mudança do `round-summary.json` (TS e C# iguais, ordem das chaves) | `getMatchStats(timeline, matchId, { individualPoints })` em `packages/match-engine/src/stats/match-stats.ts`; `MatchStatsRules.GetMatchStats` | Só no C#: viola "regras do vôlei com golden TS e C#" |
| 3. `ProjectionVersion` 1 → 2 e colunas `serves`, `serve_points_won`, `team_points_on_court`, `attributed_team_points_on_court` (`int not null default 0`, `CHECK` parte ≤ todo) | migração `AddMemberMatchDetail` | Somar relendo os streams a cada abertura da aba Eu: fora do cache da ADR 0071 |
| 4. Rota `GET /v1/me/matches` separada | chave `queryKeys.myMatches()` (`["me", "matches"]`, sem ano: o servidor escolhe a temporada, como `myStats()`; persistida como ela; S1) | Embutir em `/v1/me/stats`: centenas de linhas em toda abertura |
| 5. Chave de configuração `mvp.individualPointsRequired` (sim/não, padrão não, grupo e rodada, Pro como a `mvp.individualPoints`), obrigatoriedade **só no app**, sem evento novo nem regra no servidor | linha nova na tabela de `configuracao.md`; nenhum campo no `MatchStarted` | (a) congelar no `MatchStarted`: muda o evento, o golden e o porte C#, e quebra celular de versão antiga que lê o stream; (b) servidor recusar ponto sem atribuição: o ponto chega antes da resposta (ADR 0031) e a quadra offline travaria |

- Nada mais é difícil de reverter: pontos fortes, limites, frases e o comportamento da folha são código do app e do `Stats`.

## Criteria

### S1: Histórico de partidas na aba Eu (P1)

1. WHEN o jogador abre a aba Eu com ao menos uma partida na temporada THEN o app SHALL mostrar, abaixo de "Por grupo", a seção "Suas partidas" com até 10 partidas (pergunta 312), mais recente primeiro, e "Ver todas" quando houver mais de 10.
2. WHEN o jogador toca "Ver todas" THEN o app SHALL abrir a tela "Suas partidas" com todas as partidas da temporada, agrupadas por rodada ("ter., 24 de nov. · Racha de terça").
3. A linha SHALL mostrar "Vitória", "Derrota" ou "Sem vencedor", o placar com os pontos do time dele primeiro, o grupo e "No banco" quando ele não entrou em nenhum rali.
   - A venceu 15×12 e ele no B → "Derrota", "12 × 15"; fim manual sem rali → "Sem vencedor", "0 × 0".
4. `GET /v1/me/matches` SHALL devolver só partidas terminadas de rodadas que contam (não canceladas, com stream), da temporada, com o membro em `teams.a` ou `teams.b`; ordem: `startsAt` desc, e dentro da rodada a ordem dos `MatchEnded` desc.
   - cancelada com 3 partidas → 0 linhas; partida aberta → fora; rodada de 31/12 às 22h em São Paulo → temporada do ano anterior.
5. IF a partida é de grupo que a pessoa deixou THEN `groupName: null`, `canOpen: false` e o app SHALL mostrar "Grupo que você saiu", sem seta nem toque (pergunta 311).
6. IF `year` é inválido THEN 400 `stats.year-invalid`.
7. WHEN um ponto é corrigido ou desfeito numa partida terminada THEN a leitura seguinte SHALL devolver placar e resultado novos.
8. WHILE sem internet com cache THEN a lista do cache SHALL aparecer com a faixa offline (`offlineTexts.bannerNow`); sem cache, o estado vazio offline com "Tentar de novo".
9. IF a temporada não tem partida THEN a seção SHALL não aparecer.
10. A resposta SHALL ter só ids, nome do grupo, datas e inteiros: nenhum nome de outra pessoa, rating, semente ou nota do admin (varredura da ADR 0071 nas rotas novas).

### S2: Dados gerais da partida (P1; S2a motor, S2b rota e tela)

11. WHEN o jogador toca uma linha com `canOpen: true` THEN o app SHALL abrir a tela "Partida" com placar por set, vencedor, evolução do placar por set (gráfico com `react-native-svg`, já instalado), "Maior sequência de pontos", "Pontos no saque" e "Pontos na recepção" de cada time (ganhos ÷ ralis e percentual) e "Por rotação" quando houver.
12. `getMatchStats` SHALL contar só ralis ativos, com o time que sacava logo antes do ponto (regra 2 de `estatisticas.md`).
    - m1: A sacou 30 ralis e ganhou 18 → `a.serve = {30, 18}`, `b.reception = {30, 12}`; m2: ponto desfeito no meio de 6 seguidos de A → `longestRun` 5; m3: `ServingTeamChanged` no meio do set muda só os ralis seguintes.
13. `longestRun` SHALL ser a maior série de pontos seguidos de um time dentro de um set.
14. WHERE a rotação do time está ligada THEN `rotations` SHALL ter uma linha por rotação (`index` pela zona do levantador, `setterZone`; no Livre, pela vaga 1) com ralis e pontos ganhos; desligada, `null` e o bloco some.
    - m4: Livre com troca de saque em todo rali → 6 linhas por time; m5: areia 2x2 → `null`.
15. WHERE a rodada tem "Pontos individuais" ligado THEN `teams.<lado>.pointsByKind` SHALL somar `attack`, `block`, `ace`, `other`, `opponentError` e `unattributed` pelas atribuições resolvidas (a última válida de cada ponto ativo), e a soma das seis SHALL ser igual a `points` do lado; desligado, `null` e o bloco "De onde vieram os pontos" some.
    - m9: 25 pontos = 10 ataques + 2 bloqueios + 3 aces + 0 outro + 6 erros de B + 4 sem autor; m10: atribuição de ponto depois revertido não conta; m11: atribuição trocada duas vezes → vale a última.
16. O bloco "De onde vieram os pontos" SHALL mostrar a cobertura "21 de 25 pontos marcados no 'De quem foi?'".
17. IF a partida não terminou ou o `matchId` não é da rodada THEN 404 `stats.match-not-found`; IF snapshot ocupado THEN 503 `matches.court-busy` e a tela mostra o erro com "Tentar de novo".
18. IF quem chama não é membro ativo THEN a rota SHALL responder como `GET .../summary`; o app nunca oferece o toque.
19. WHILE sem internet e sem cache THEN "Sem internet" com "Tentar de novo"; com cache, os dados e a faixa offline.
20. A tela SHALL ter "Voltar", data e grupo no cabeçalho, textos em `strings/stats.pt-BR.ts`, alvos ≥ 44 dp, contraste AA, e caber em 360, 390 e 430 dp com fonte a 1,3 sem cortar número.

### S3: "Você nesta partida" e tendência (P1)

21. A tela "Partida" SHALL mostrar "Você nesta partida": lado, "Em quadra" ou "No banco", saldo em quadra ("+4"), saques e pontos no próprio saque (só com rotação ligada) e, com "Pontos individuais" ligado, "Ataques 4 · Bloqueios 1 · Aces 2".
    - m6: entra pelo banco no 2º set → saldo só dos ralis em quadra; m7: líbero → 0 saques, nunca ace nem bloqueio; m8: banco que não entrou → "No banco", saldo 0.
22. A rota da partida SHALL trazer só a linha `me` da pessoa do token (pergunta 310).
23. "Estatísticas" SHALL mostrar "Últimas 5 rodadas: 18 partidas, 61% de vitórias, saldo +14"; com menos de 5 rodadas, "Últimas N rodadas"; com 0, some.

### S4: Saldo por partida, saque e cobertura na projeção (P2, motor)

24. `getRoundSummary` (TS e C#) SHALL acrescentar `members: [{ memberId, onCourt, plusMinus }]` a cada partida terminada e `serves`, `servePointsWon`, `teamPointsOnCourt`, `attributedTeamPointsOnCourt` (com `opponent-error`; 0 com a opção desligada) a cada jogador; `ProjectionVersion` SHALL subir para 2.
    - propriedades no golden: `players[].plusMinus` = soma dos `members[].plusMinus` do membro; `attack + block + ace + other ≤ teamPointsOnCourt`; `attributedTeamPointsOnCourt ≤ teamPointsOnCourt`.
25. A exportação (`stats`) SHALL levar os quatro campos novos por rodada.
26. `GET .../summary` SHALL manter a forma de antes (teste de contrato).
27. Cada linha de `GET /v1/me/matches` SHALL ter `plusMinus`, e o app SHALL mostrar "+3" na linha.
28. IF uma rodada ainda tem projeção v1 THEN a leitura SHALL refazê-la (integração: v1 guardada → v2, uma linha).

### S5: Pontos fortes (CANCELADA pelo Gabriel em 02/12/2026: "nao vamos fazer a S5"; critérios abaixo ficam só como registro)

29. WHEN a temporada tem ao menos 10 partidas terminadas THEN a aba Eu SHALL mostrar "Seus pontos fortes" com até 3 cartões, em ordem de força (maior distância relativa da referência), cada um com título, número e base ("em 34 partidas").
30. Candidatos:
    - **Ataque / Bloqueio / Ace** (rodadas com "Pontos individuais" e cobertura do critério 31): pontos do tipo por partida em quadra ≥ 1,5 × média agregada do grupo, com ≥ 10 partidas cobertas e ≥ 5 pontos do tipo. "Bloqueio é seu forte: 1,4 ponto de bloqueio por partida (média do grupo: 0,6)".
    - **Saque** (rotação ligada): pontos no próprio saque ÷ saques ≥ média agregada do grupo + 5 p.p., com ≥ 30 saques.
    - **Parceria**: maior aproveitamento com o mesmo companheiro, ≥ 6 partidas juntos e ≥ 10 p.p. acima do próprio. "Com Ana no time: 8 vitórias em 10".
    - **Saldo em quadra**: média por partida em quadra > 0 e acima da média agregada do grupo, ≥ 10 partidas em quadra.
    - **Sequência**: maior da temporada ≥ 4. **Presença**: ≥ 80% com ≥ 5 rodadas realizadas.
    - bordas: 29 saques → fora; 6 juntos e 10 p.p. → entra; 5 juntos com 5 de 5 → fora.
31. IF a cobertura do jogador (`attributedTeamPointsOnCourt ÷ teamPointsOnCourt` na temporada, só rodadas com a opção) ou a do grupo é menor que 70% (pergunta 306) THEN nenhum candidato por tipo SHALL entrar; o que entrar diz a base ("em 14 partidas com o 'De quem foi?'").
    - 69% → fora; 70% → pode entrar; grupo que nunca ligou a opção → nenhum candidato por tipo, sem erro.
32. IF nenhum candidato passa THEN "Jogue mais N partidas para ver seus pontos fortes" (N = 10 − partidas) com menos de 10, ou "Ainda sem um destaque claro nesta temporada".
33. As frases SHALL descrever o que aconteceu: nunca "o melhor", nível, rating ou nota do admin; `StrengthRules` não referencia o namespace `Ratings` (teste de arquitetura).
34. O parceiro SHALL ser membro ativo de grupo ativo da pessoa; a rota devolve `partnerMemberId` e `groupId`, e o app resolve o apelido pela consulta de membros existente.
35. A média do grupo SHALL ser agregada em inteiros, nunca a linha de outra pessoa; com menos de 3 membros na base, o candidato fica fora.
36. WHEN uma correção (inclusive atribuição preenchida depois) muda uma rodada THEN os pontos fortes SHALL mudar na leitura seguinte.

### S6: "De quem foi?" obrigatório (P1, opção do grupo; independe de S1 a S5)

Fatos do código: a folha é `features/court/ui/AttributionSheet.tsx` (tela 31), que fecha por "Pular" ou toque fora (`onDismiss={props.onClose ?? props.onSkip}`); "Sem resposta, sem evento" e o próximo ponto fecha (`placar.md`, `decisoes.md`); a proteção depois do ponto é `POINT_COOLDOWN_MS` = 700 (`court.data.ts`, `court-guard.reducer`). A mudança é só no app e na configuração: o motor, o `PointAttributed` e o stream ficam iguais (door 5), então não há golden novo nem quebra com celular de outra versão.

37. A configuração SHALL ganhar `mvp.individualPointsRequired` (sim/não, padrão **não**, pergunta 314), no grupo e na rodada, Pro como a `mvp.individualPoints`; a tela 18 "Como jogamos" e a 20 (criar rodada) SHALL mostrar o interruptor "Todo ponto precisa de autor" logo abaixo de "Pontos individuais", só visível com ele ligado. Só Admin e Co-admin mudam.
    - `individualPoints: false` com `required: true` → guardado; efetivo = não obrigatório; religar o pai volta como estava.
38. WHILE a partida aberta tem a regra ligada (critério 41), WHEN um ponto é marcado THEN a folha SHALL abrir sem "Pular" e as zonas de ponto, o "Corrigir" e o menu da partida SHALL ficar inacessíveis até a resposta (o DESFAZER continua, critério 42).
39. WHEN quem marca tenta fechar sem resposta completa (toque fora, X, voltar do Android) THEN a folha SHALL ficar aberta e mostrar o aviso (pergunta 316): sem nada escolhido, **"Escolha o tipo do ponto e quem fez. Neste grupo, todo ponto precisa ser marcado."**; com o tipo e sem o jogador, **"Falta escolher quem fez o ponto."** O leitor de tela SHALL anunciar o aviso (`accessibilityLiveRegion` / `AccessibilityInfo.announceForAccessibility`, já no React Native).
40. Resposta completa SHALL ser: `attack`, `block`, `ace` ou `other` com autor válido pelas regras de hoje (em quadra no rali, Ace só do sacador, líbero sem Ace nem Bloqueio), ou `opponent-error` sem autor. "Outro" vale (pergunta 315). Só então a folha fecha e grava o `PointAttributed` de hoje.
41. A regra SHALL ser lida da configuração resolvida da rodada quando a partida começa e valer até o `MatchEnded`; mudar o ajuste no meio vale da próxima partida (pergunta 317). O valor fica no SQLite da quadra junto da partida (fora do stream), e sobrevive a fechar o app.
42. A folha obrigatória SHALL oferecer "Desfazer ponto" (o DESFAZER de hoje, `RevertedTo`), que fecha a folha e tira o ponto.
43. WHEN quem marca usa DESFAZER logo depois de responder THEN sai só o preenchimento (como hoje) e a folha SHALL abrir de novo para aquele ponto; o segundo DESFAZER tira o ponto. WHEN uma volta pelo Corrigir (24) deixa pontos que ficam sem preenchimento THEN a folha obrigatória SHALL pedir cada um, do mais antigo, um por vez.
44. WHEN o ponto decide o set ou a partida THEN a folha obrigatória SHALL vir antes da confirmação de fim de set (25) e de fim de partida (11); a lista de pendentes do fim do set continua com "Pular" (pergunta 318).
45. Nos primeiros 700 ms depois do ponto (`POINT_COOLDOWN_MS`, o mesmo relógio do `court-guard.reducer`), os botões da folha SHALL ignorar toques, para o segundo toque rápido na zona do placar não virar resposta.
    - toque em 699 ms → ignorado; 700 ms → aceito.
46. Sem internet, a regra SHALL funcionar igual (tudo local; a resposta entra no lote como hoje).
47. O papel Placar SHALL seguir a mesma regra; quem assume a quadra (ADR 0063) lê a regra da rodada no próprio aparelho ao assumir e a aplica à partida aberta.
48. IF um aparelho de versão sem o ajuste marca a partida, ou ela começou antes de ligar, THEN pontos sem autor continuam aceitos (não há regra no servidor) e aparecem como "sem atribuição" (critérios 15 e 16). Subir a versão mínima do app (flag da E5.3 Parte 2) só se o Gabriel quiser (pergunta 319).
49. Um app da versão atual da `main` que recebe a configuração com a chave nova SHALL continuar abrindo a configuração e a quadra (teste com a resposta nova no leitor atual).
50. A lógica de "pode fechar?" e do aviso SHALL estar em `attribution-sheet.reducer.ts` (ações tipadas, `switch` exaustivo, sem efeito colateral), testada sem React para cada caminho de fechar, com e sem regra, tipo sem autor, `opponent-error`, 699 e 700 ms.

### Comum a todas as fatias

51. A R105 SHALL sair por **EAS Update** no build da Play atual: nenhuma dependência nativa nova, nenhuma mudança em `apps/mobile/app.json`, plugins ou pastas nativas; gráficos só com `react-native-svg` 15.16.0, já instalado. Conferência em toda fatia: `npx expo-fingerprint` (ou `npx @expo/fingerprint`) em `apps/mobile` na `main` antes e na branch depois dá o **mesmo hash** de `runtimeVersion` (política `fingerprint` do `app.json`); hash diferente reprova a revisão.
52. Componentes novos seguem `react-composition-patterns` (variante explícita, como `MatchRow` e `LockedMatchRow`, e `AttributionSheet` com modo obrigatório como variante composta, não prop booleana de modo; `children`; sem `forwardRef`) e `docs/padroes/frontend.md`: dado do servidor só no TanStack Query, consultas pela porta `SacouApi` com fake, nenhum número em estilo, reducer puro onde há transição (S6).
53. Toda tela mexida é conferida no emulador Android (aba Eu, "Suas partidas", "Partida", tela 18, quadra com a folha obrigatória) antes do merge.

## Casos de teste

- **Golden TS e C# (`match-stats.json`, `round-summary.json`):** m1 a m11; `RevertedTo` de um `LineupChanged`; fim manual sem rali; pontos depois do último `SetEnded` num fim manual; areia 4x4; 6x2 e 5x1 com líbero (sacador nunca o líbero); "Pontos individuais" desligado com atribuições no stream.
- **Stats (xUnit):** histórico (ordem, virada do ano, cancelada, grupo deixado); `StrengthRules` em cada borda e um abaixo (amostra, 69/70%, 3 membros); empate entre parceiros (mais partidas juntos, depois primeira aparição, nunca UUID); só de banco; (a tendência não é do servidor: ver "Settled mid-build"; testada no app com 3 rodadas, 5 rodadas distintas, 1 rodada e 0 partidas).
- **Integração (Postgres real):** correção de ponto e atribuição tardia mudam histórico, cobertura e ponto forte; v1 → v2; não-membro; rodada de outro grupo; varredura de chaves proibidas (`mu`, `sigma`, `rating`, `ordinal`, `level`, `note`); chave nova da configuração com padrão, validação e permissão (Jogador e Placar → 403).
- **App (Vitest):** formatação ("12 × 15", "+3", "−2", "61%", "1,4", "—"), frases com plural, cobertura, grupo deixado, offline; escala em 3 larguras e 44 dp; `attribution-sheet.reducer` (critério 50); folha sem "Pular" no modo obrigatório; DESFAZER reabre a folha; fim de set depois da folha; regra lida no começo da partida e não no meio.
- **Fingerprint:** hash igual antes e depois (critério 51).
- **Sabotagens sugeridas:** saque lido depois do ponto; `longestRun` sem zerar no set; mínimo de amostra ou cobertura removido; `opponentError` somado ao jogador; linhas de outros membros na rota da partida; `ProjectionVersion` sem subir; folha obrigatória que fecha no voltar do Android; resposta aceita aos 600 ms; regra trocada no meio da partida.

## Out of scope

| Excluded | Why |
| --- | --- |
| Captura nova na quadra (recepção, erro individual) | Escopo aceito: só dado já gravado; a S6 só obriga o que já se marca |
| Regra no servidor que recuse ponto sem atribuição | Door 5: o ponto chega antes da resposta e a quadra é offline |
| Obrigar os pendentes do fim do set | Pergunta 318 |
| Números por pessoa dos outros na "Partida" | Pergunta 310 |
| Pontos a melhorar | Pergunta 313 |
| Abrir a "Partida" pelo Resumo (12), filtro de ano e grupo | Outras entradas; `docs/ideias.md` se o Gabriel quiser |
| Ranking, comparação com jogador nomeado, rating, faixa, nota do admin | `decisoes.md` |
| Qualquer mudança nativa, de `app.json` ou dependência nativa | Restrição do Gabriel: sai por EAS Update (critério 51) |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Temporada | Ano civil em `America/Sao_Paulo` | Regra 31 de `estatisticas.md` | n |
| Lista sem paginação | Temporada inteira (pior caso ~600 linhas, ~90 KB) | Mesma leitura do `/v1/me/stats` | n |
| Sacador | Vaga 1 do time que saca logo antes do ponto, só com rotação ligada | `OnCourtInTheRally` já resolve a vaga | n |
| Tela "Partida" | Calculada a cada leitura pelo snapshot, `no-store`, cacheada só no app | Partida terminada só muda por correção | n |
| Atribuições só com a opção da rodada ligada | Mesma regra do resumo (ADR 0071) | Consistência | n |
| Saída por EAS Update | Sem nativo novo; `react-native-svg` para gráficos | Restrição do Gabriel, repassada pelo orquestrador | y |
| Layout | Seções como as de `Perfil.dc.html`; "Partida" com cartões como os de `Resumo.dc.html`; interruptor como os da `AjustesGrupo.dc.html` | Não há tela desenhada; o emulador confere | n |

**Open questions:** 306 a 319, abaixo e em `docs/estado/perguntas.md`.

306. (bloqueia S5) Cobertura mínima do "De quem foi?" para afirmar um ponto forte por tipo: (1) 70%, no jogador e no grupo; (2) 50%; (3) 90%. **Recomendação: 1.**
307. Grátis ou Pro? (1) tudo grátis no piloto; (2) histórico grátis, pontos fortes no Pro; (3) tudo Pro. **Recomendação: 1.**
308. (bloqueia S5) Amostra mínima: (1) a do critério 30; (2) metade; (3) o dobro. **Recomendação: 1.**
309. (bloqueia S5) Referência: (1) tipos, saque e saldo contra a média agregada do grupo, parceria contra o próprio aproveitamento; (2) tudo contra o próprio; (3) tudo contra o grupo. **Recomendação: 1.**
310. Na "Partida", números por pessoa: (1) só times e "Você"; (2) saldo e tipos de cada um; (3) tudo de todos. **Recomendação: 1.**
311. Grupo que a pessoa saiu: (1) "Grupo que você saiu", sem abrir; (2) não aparece. **Recomendação: 1.**
312. Partidas na aba Eu antes do "Ver todas": (1) 10; (2) 5; (3) só da última rodada. **Recomendação: 1.**
313. "Pontos a melhorar"? (1) não; (2) sim. **Recomendação: 1.**
314. (bloqueia S6; diferença da tela 18 desenhada) Ajuste novo "Todo ponto precisa de autor" abaixo de "Pontos individuais", padrão desligado, só visível com ele ligado, Pro como ele: (1) assim; (2) padrão ligado quando "Pontos individuais" liga; (3) um seletor único "Pontos individuais: desligado / opcional / obrigatório". **Recomendação: 1.**
315. (bloqueia S6) "Outro" conta como resposta no modo obrigatório? (1) sim, com autor; (2) não, só ataque, bloqueio, ace ou erro do adversário. **Recomendação: 1** (sem ele, quem marca escolhe um tipo errado só para fechar).
316. (bloqueia S6; diferença da tela 31) Textos e saída da folha: (1) sem "Pular", com "Desfazer ponto" e os avisos do critério 39; (2) igual, mas sem "Desfazer ponto" (só o DESFAZER da tela); (3) outro texto do Gabriel. **Recomendação: 1.**
317. (bloqueia S6) Mudar o ajuste no meio de uma partida: (1) vale da próxima partida; (2) vale no próximo ponto. **Recomendação: 1** (a quadra lê a configuração ao começar a partida; o 2 pede reler a configuração durante o jogo, inclusive offline).
318. Os pontos pendentes no fim do set (25) também ficam obrigatórios? (1) não, continuam com "Pular"; (2) sim. **Recomendação: 1** (com a regra ligada, só sobram pendentes de antes do ajuste ou de outro aparelho; travar o fim do set por eles para o jogo).
319. Subir a versão mínima do app junto da S6, para todo aparelho conhecer a regra? (1) não, os pontos sem autor de versões velhas aparecem como "sem atribuição"; (2) sim. **Recomendação: 1** (a R105 sai por EAS Update, que já atualiza quem abre o app).

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `AjustesGrupo.dc.html` (18): sem o ajuste "Todo ponto precisa de autor" | Interruptor novo abaixo de "Pontos individuais" | pendente - pergunta 314 |
| `PontoIndividual.dc.html` (31): "Pular" e toque fora fecham | No modo obrigatório, sem "Pular", com "Desfazer ponto" e aviso | pendente - pergunta 316 |
| Critério 37: interruptor nas telas 18 e 20 (criar rodada) | Só na tela 18; a 20 não ganha o ajuste nesta fatia. A rodada herda do grupo e o ajuste por rodada fica para depois | AD-013, desvio da S6 (revisão do PR #315) |
| `PontoIndividual.dc.html` (31): "Desfazer ponto" sempre | Só quando o ponto perguntado é a última ação; senão some, e a nota troca de texto | revisão do PR #315 |

O resto do que `Perfil.dc.html` desenha continua igual (AD-001 vale). As respostas viram `AD-NNN` em `.specs/STATE.md`.

## Sources

- Pedidos e esclarecimentos do Gabriel - binding - `request.md`.
- `design/mvp/Perfil.dc.html` (14), `design/mvp/AjustesGrupo.dc.html` (18), `design/mvp/PontoIndividual.dc.html` (31) - binding para o que já existe.
- `design/mvp/Resumo.dc.html` (12) - non-binding - cartões.
- `docs/dominio/estatisticas.md`, `placar.md` (ponto individual), `configuracao.md`; ADR 0031, 0032, 0063, 0071, 0081; `decisoes.md`; `produto.md` itens 9 e Pro.
- Código: `Stats/Projections/StatsProjector.cs`, `Stats/Infrastructure/Rows.cs`, `Stats/GetMyStats/*`, `Stats/GetRoundSummary/GetRoundSummaryEndpoint.cs`, `Matches/Contracts/ICourtSessionResults.cs`, `PlayerStatistics/StatisticsRules.cs` e `MatchTallies.cs`, `packages/match-engine/src/stats/round-summary.ts`, `apps/mobile/src/features/profile/ui/ProfileScreen.tsx`, `queries/stats-queries.ts`, `features/court/ui/AttributionSheet.tsx`, `court.data.ts`, `apps/mobile/app.json` (`runtimeVersion.policy: fingerprint`).

## Fatias e tamanho

| Fatia | Conteúdo | Estimativa | Desenvolvedor |
| --- | --- | --- | --- |
| S1 | `/v1/me/matches` + seção e tela "Suas partidas" | ~900 linhas | Sonnet |
| S2a | `getMatchStats` TS + porte C# + golden | ~800 (motor) | **Opus** |
| S2b | `DescribeMatchAsync`, rota, tela "Partida" com gráfico SVG | ~1.000 | Sonnet |
| S3 | "Você nesta partida" + tendência | ~600 | Sonnet |
| S4 | resumo com `members[]`, saque e cobertura, `ProjectionVersion` 2, migração, exportação | ~800 (motor) | **Opus** |
| S5 | `StrengthRules` + cartões | ~1.000 | Sonnet |
| S6 | ajuste na configuração (API e telas 18 e 20) + folha obrigatória com reducer | ~900 | Sonnet (sem mudança de motor) |

A S6 pode correr em paralelo com a S1 (API e app em áreas diferentes; respeitar o limite de 2 desenvolvedores por área).

Segurança: **sensível** (dados pessoais de desempenho; rotas novas com controle de acesso; risco de vazar rating, nota do admin ou números de outra pessoa; ajuste novo com permissão). `revisor-seguranca` na S1 e na S2b; nas outras, revisão única. Atualizar `docs/seguranca/dados-pessoais.md` (saque, saldo por partida, cobertura, pontos fortes derivados) e `modelo-de-ameacas.md` (rota da partida com id adivinhado responde igual a inexistente).

Riscos: (1) `ProjectionVersion` 2 refaz toda rodada na primeira leitura de cada grupo, sob `court-sync` e `RebuildBudget`; (2) sacador errado em 6x2, 5x1 ou com líbero — golden cobre; (3) atribuição esparsa faz ponto forte por tipo mentir — cobertura (306) e cobertura visível; (4) folha obrigatória atrasa o jogo e incentiva resposta errada para fechar ("Outro" ajuda, pergunta 315) — conferir com o Gabriel num teste no celular; (5) toque duplo virando resposta — critério 45; (6) mudança acidental do fingerprint (ex.: importar um módulo Expo nativo novo) bloquearia o EAS Update — critério 51 em toda fatia.
