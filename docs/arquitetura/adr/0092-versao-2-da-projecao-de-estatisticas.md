# ADR 0092 · Versão 2 da projeção de estatísticas: saldo por partida, saque e cobertura

**Status:** aceito (02/12/2026), R105 S4. **Decidido por:** orquestrador, dentro do plano aprovado (porta 3 de [`.specs/features/R105/plan.md`](../../../.specs/features/R105/plan.md), respostas 306 a 319 = recomendações). Complementa a [ADR 0071](0071-projecoes-de-estatisticas-mvp-e-rating.md) e a [ADR 0081](0081-snapshot-em-memoria-do-stream-da-quadra.md).

## Contexto

A S1 da R105 entregou `GET /v1/me/matches` com `plusMinus` nulo: o saldo de cada membro por partida só existia no replay. A S5 vai precisar de saque e da cobertura do "De quem foi?" por rodada, sem reler os streams a cada abertura da aba Eu. Tudo isso já sai da linha de cada membro de `getMatchStats` (S2a, regra 42 de `estatisticas.md`).

## Decisão

- **D1 · Um só algoritmo.** `getRoundSummary` (TS) e `RoundSummaryRules` (C#) chamam `getMemberMatchDetails` / `MatchStatsRules.GetMemberMatchDetails`, que usam as mesmas funções da linha do membro de `getMatchStats`, com os ralis calculados uma vez para a rodada inteira. O resumo ganha `finishedMatches[].members` e quatro inteiros por jogador (regra 46). Golden `round-summary.json` com r20 e r21, refeitos à mão a partir de m6 e m9, e as propriedades do critério 24 conferidas em todos os casos.
- **D2 · `ProjectionVersion` 2 e quatro colunas.** `round_member_stats` ganha `serves`, `serve_points_won`, `team_points_on_court` e `attributed_team_points_on_court` (`int not null default 0`, `CHECK` parte ≤ todo), migração `AddMemberMatchDetail`. É só expandir: a versão que está rodando grava sem as colunas (padrão 0, `CHECK` satisfeito) e ignora as chaves novas do `jsonb`.
- **D3 · A linha da versão anterior continua servida enquanto não é refeita** (risco 1 do plano). Subir a versão deixa toda rodada velha de uma vez; o `RebuildBudget` (20 por requisição), o portão do grupo e o snapshot ocupado já impedem que uma leitura trave, mas tirariam rodadas da resposta até as leituras seguintes. Por isso uma linha do mesmo stream e dos mesmos fatos, de versão menor, que não pôde ser refeita agora, é servida como está: os inteiros dela estão certos; os campos que a versão antiga não tinha vêm ausentes (`members` nulo no contrato, então `plusMinus` nulo na linha de `/v1/me/matches`; zeros nos quatro campos). Ela continua velha e a leitura seguinte a refaz. Linha de outro stream, de outros fatos ou com menos eventos continua fora, como antes.

## Consequências

- Durante a troca de revisão no deploy, a revisão antiga vê as linhas da versão 2 como velhas e pode refazê-las na versão 1 (o `upsert` aceita o mesmo número de eventos); a revisão nova as refaz de novo. Custa replays, nunca um dado errado, e termina quando a antiga sai.
- Nenhum contrato público muda de forma: `GET .../summary` igual (teste das chaves), `/v1/me/matches` só passa a preencher `plusMinus`; a exportação ganha os quatro campos por rodada (fora do OpenAPI).
- A próxima mudança do resumo sobe a versão de novo e herda D3.
