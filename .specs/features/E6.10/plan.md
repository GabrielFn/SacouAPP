# E6.10 · Excluir grupo

**Approved**: 2026-11-29 - user: "aprovo com as recomendações" (perguntas 258 a 263 seguem as recomendações)
**Settled mid-build:** none
**Review:** <escrito quando a revisão for enviada>
**Fix pass:** <escrito quando a correção for feita>

> **Depende do Gabriel antes do código:** perguntas 258, 260 e 261 (marcadas `blocks`) mudam o que o admin vê na S1. A 259 (prazo do grupo excluído) não trava S1 a S3, mas trava fechar a linha da LGPD (`blocks go-live`). Tarefa **sensível** (dados pessoais: nomes dos convidados, nome do grupo, notas): precisa do `revisor-seguranca` na Parte 1; na Parte 2, um único Opus faz as duas revisões (`CLAUDE.md`, economia de tokens, regra 3).

## Problem

Hoje não existe rota que apague um grupo (achado da E6.2, `dados-pessoais.md:43`; `ideias.md:19`). Um racha que acabou, ou um grupo criado por engano ou para teste, fica para sempre na lista de todos os membros, com o nome (que pode ter nome de pessoa), os nomes dos convidados sem conta, os links de convite e o link `/r` das rodadas vivos. O admin não tem como tirá-lo do ar, e o único caminho é cada membro sair um a um, o que o último admin nem consegue (`groups.last-admin`). O inventário da LGPD registra o "grupo abandonado" com prazo "enquanto existir" (`lgpd-checklist.md:42`, pergunta 200). A fonte não traz número de casos.

Quando isto sair: o Admin exclui o grupo em "Como jogamos" digitando o nome dele; o grupo some do app para todos (lista, telas, convites, link da rodada, notificações), as partidas continuam contando na cartinha de cada jogador, os nomes dos convidados sem conta são apagados na hora e o suporte consegue trazer o grupo de volta.

## Shape

Reusa a fatia de escrita de membros (`GroupWrite` + `IGroupStore.ExecuteInGroupLockAsync`, a trava `FOR UPDATE` da D8 do ADR 0040, o `ForgetGuest` da remoção de convidado e a revogação de convites), o filtro de acesso (`GroupAccessFilter`, que já dá 404 a quem não é membro) e, no app, o efeito `groupGoneEffects`, que já tira do cache um grupo que respondeu 404 `groups.group-not-found`, e o `confirmMatches` da exclusão de conta. As regras que mudam o resultado (quem exclui, o que acontece com convites e convidados, quais leituras enxergam o grupo excluído, quando o nome confere) rodam no domínio do Groups (`Group.Delete`, testado em xUnit), nas consultas do `PostgresGroupStore` (testes de integração com Postgres real) e num seletor puro do app (Vitest).

1. `DELETE /v1/groups/{groupId}` -> `GroupAccessFilter` (exists) - usuário registrado, membro ativo do grupo **vivo**, permissão nova `DeleteGroup` (só Admin); entrega `GroupAccess` ao handler.
2. `DeleteGroup` endpoint (new, fatia como `LeaveGroup`) -> `GroupWrite.ExecuteAsync` (exists) - chama `store.ExecuteInGroupLockAsync` com `group.Delete(actor, now)`.
3. `PostgresGroupStore.ExecuteInGroupLockAsync` (exists) - `GroupRowLock` trava só grupo vivo (door 2); carrega o agregado; `Group.Delete` (new) confere quem age sob a trava, revoga os convites válidos, remove os convidados sem conta e devolve um `GroupChange` com a marca de exclusão; o store grava `deleted_at` e `deleted_by_member_id` (door 1), os convites, os membros convidados e apaga as linhas de `groups.guests`, numa transação.
4. out: 204. Toda leitura do Groups passa a tratar grupo excluído como inexistente (door 3): o filtro, a lista "meus grupos", a prévia do convite, o nome do grupo (`IGroupDirectory`), os membros ativos (`IGroupMembership`, `IMemberAccounts`, `IRoundListNames`), a contagem dos 100 grupos, os bloqueios da exclusão de conta e o painel do operador. Os outros módulos (Sessions, Matches, Notifications, Stats) não mudam de tabela: perguntam ao Groups e recebem "não existe".
5. Exceções fechadas (door 3): a exclusão de conta trava e limpa também os grupos excluídos; a exportação e a cartinha (`IUserMemberships`) enxergam o vínculo no grupo excluído, como vínculo inativo e sem nome.
6. App: `GroupSettingsScreen` (exists) ganha a seção "Excluir grupo" só para o Admin -> diálogo com o nome digitado -> `SacouApi.deleteGroup` (new) -> mutação com o efeito de cache `deleteGroup` (como `leaveGroup`) -> lista de grupos.

```mermaid
sequenceDiagram
    participant App as App (tela 18)
    participant F as GroupAccessFilter
    participant E as DeleteGroup endpoint
    participant S as PostgresGroupStore
    participant G as Group (domínio)
    App->>F: 1. DELETE /v1/groups/{groupId}
    F->>E: 1. GroupAccess (Admin ativo, grupo vivo)
    E->>S: 2. ExecuteInGroupLockAsync
    S->>S: 3. FOR UPDATE ... AND deleted_at IS NULL
    S->>G: 3. Delete(actor, now)
    G-->>S: 3. GroupChange (marca, convites, convidados)
    S->>S: 3. grava e commit
    S-->>App: 4. 204
    App->>App: 6. tira o grupo do cache e vai para a lista
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | "Grupo inexistente" passa a incluir "grupo excluído". Quem decide hoje: `GroupAccessFilter`, `GroupRowLock` (toda escrita sob trava), `FindOverviewAsync` (detalhe e nome para o `/r` e as notificações), `ListActiveGroupsAsync`, `FindInvitePreviewAsync`, `CountActiveGroupsAsync`, `ListGroupsWhereActiveAdminAsync`, `StoreMemberAccounts`, `PostgresGroupsMetrics`, `PostgresGroupSettingsStore` (conferência do `ManageSettings`), `PostgresMemberLevelStore`, `StoreRoundListNames` |
| domain | `GroupPermission` ganha `DeleteGroup`, só no conjunto do Admin (`RolePermissions.Everything`) |
| stored data | duas colunas novas, nulas, em `groups.groups`; nada a migrar (todo grupo existente é vivo) |
| readers | lista de grupos e todas as telas do grupo no app (somem por 404); página `/r/{code}` (estado de link inválido); prévia e aceite do convite (`groups.invite-invalid`); push e lista de notificações (somem); cartinha `GET /v1/me/stats` (continua contando, sem nome); exportação (sem nome); bloqueios da exclusão de conta (não conta); painel do operador (some) |

```mermaid
erDiagram
    GROUPS ||--o{ MEMBERS : "tem"
    GROUPS ||--o{ INVITES : "tem"
    GROUPS ||--o{ GUESTS : "tem (apagadas na exclusão)"
    GROUPS ||--|| GROUP_SETTINGS : "tem"
    MEMBERS ||--o| GUESTS : "nome do convidado"
    MEMBERS ||--o{ MEMBER_LEVELS : "nota"
    MEMBERS |o--o| GROUPS : "deleted_by_member_id"
```

New: `groups.groups.deleted_at` (`timestamptz`, nula) e `groups.groups.deleted_by_member_id` (`uuid`, nula, aponta para o `MemberId` do Admin, sem FK). One-way constraints: `CHECK ((deleted_at IS NULL) = (deleted_by_member_id IS NULL))` (door 1).

```mermaid
stateDiagram-v2
    [*] --> Vivo : POST /v1/groups
    Vivo --> Excluido : DELETE /v1/groups/{id} (Admin)
    Excluido --> Vivo : SQL do suporte (docs/operacao/restaurar-grupo.md)
    Excluido --> Expurgado : limpeza por retenção depois do prazo (pergunta 259, tarefa nova)
```

**Evento:** nenhum. O Groups não tem outbox, e nenhum consumidor precisa de aviso: Sessions, Matches, Notifications e Stats perguntam ao Groups na hora da leitura e recebem "não existe" (o mesmo raciocínio do ADR 0056, D8). Se um dia vier um evento, a forma é `GroupDeleted { groupId, deletedByMemberId, deletedAt }`, só ids, nunca o nome. **Log:** `Group deleted.` em Information, sem `groupId`, `MemberId`, `userId` nem nome (teste L1 com o nome do grupo e dos convidados como textos proibidos).

**Rodada aberta e quadra ao vivo** (pergunta 258, recomendação): a exclusão não é bloqueada nem cancela nada no Sessions ou no Matches. As linhas ficam; a rodada some com o grupo e volta com ele na restauração. A quadra ao vivo no celular do placar recebe 404 na próxima sincronização e para com o aviso "não encontrado" que já existe (`sync-policy.ts`, `halt("not-found")`); os eventos ficam no aparelho.

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `DELETE /v1/groups/{groupId}` | nada (sem corpo; a confirmação pelo nome é só do app) | vazio | `204`; `403 groups.forbidden`; `404 groups.group-not-found`; `403 identity.user-not-registered`; `401` | Admin ativo do grupo vivo. Co-admin, Placar e Jogador: 403. Não membro, quem saiu, foi removido, grupo inexistente ou já excluído: 404 |
| `POST /v1/round-links/resolve` e `POST /v1/round-links/attendance` (existentes, ADR 0070) | igual | igual | passam a dar `404 sessions.round-link-invalid` quando o grupo da rodada foi excluído | igual |

Nenhuma outra assinatura muda. O contrato OpenAPI ganha a rota nova e os tipos do app são regenerados.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Exclusão lógica no banco | `ALTER TABLE groups.groups ADD deleted_at timestamptz NULL, ADD deleted_by_member_id uuid NULL, ADD CONSTRAINT ck_groups_deleted CHECK ((deleted_at IS NULL) = (deleted_by_member_id IS NULL))`; `GroupRow.DeletedAt`, `GroupRow.DeletedByMemberId` | Apagar as linhas: o `ON DELETE CASCADE` levaria membros e convidados, a cartinha perderia as partidas e o suporte não restauraria. Coluna `status` com enum: um estado só a mais, e o `CHECK` com a data já diz tudo. Tabela de arquivo: restaurar viraria cópia entre tabelas com FKs |
| 2. Trava só de grupo vivo | `SELECT id FROM groups.groups WHERE id = @id AND deleted_at IS NULL FOR UPDATE` em `GroupRowLock.TryLockAsync`; uma variante `TryLockIncludingDeletedAsync`, usada **só** pela exclusão de conta (`LockGroupsOfAsync`). O Postgres, em READ COMMITTED, reavalia o `WHERE` depois de esperar a trava, então a escrita que esperava a exclusão recebe zero linhas e devolve `groups.group-not-found` | Conferir `deleted_at` em cada handler: um esquecido grava num grupo excluído. Uma trava só com o grupo excluído incluído: a exclusão de conta acharia o grupo, mas todas as escritas comuns também |
| 3. Regra de leitura "grupo excluído é inexistente" | Filtro global do EF (`HasQueryFilter`) em `GroupRow` (`DeletedAt == null`) e em `MemberRow` (membro de grupo vivo); as leituras que precisam enxergar o grupo excluído chamam `IgnoreQueryFilters()` e ficam numa lista fechada, conferida por teste de guarda: `ListMembershipsOfUserAsync` (exportação e cartinha), `LockGroupsOfAsync`/`JoinedMeanwhileAsync` (exclusão de conta) e o SQL da restauração. Padrão que a base ainda não tem | Junção manual com `groups.groups` em cada consulta: são mais de 20 chamadas de `database.Members`/`database.Groups` (grep de 29/11) e uma esquecida vaza um grupo excluído. Marcar todos os membros como `left`: a restauração não saberia quem estava ativo, e quem "saiu" volta pelo link |
| 4. Contrato da rota | `DELETE /v1/groups/{groupId}` → 204, permissão `GroupPermission.DeleteGroup` (Admin), sem corpo | `POST /v1/groups/{groupId}/delete` com `{ name }`: o servidor conferiria o nome, mas a exclusão de conta já firmou que a confirmação digitada é do app (ADR 0056, D4) e um renomear concorrente do Co-admin recusaria a exclusão sem motivo para o Admin |
| 5. Convites e convidados não voltam | Na exclusão, todo convite válido ganha `revoked_at = deleted_at`; todo convidado ativo sem conta vira `removed` com `left_at = deleted_at` e a linha de `groups.guests` é apagada. A restauração não desfaz nenhum dos dois | Deixar os convites só "inválidos enquanto excluído": um link vazado voltaria a valer na restauração. Guardar os nomes dos convidados para a restauração: contraria a resposta 2 do Gabriel ("os nomes dos convidados sem conta são apagados") |

- Nothing else in this change is hard to reverse. A door 3 também vai para `.specs/STATE.md` (AD-006) e para o ADR 0089, porque toda leitura futura do Groups herda a regra.

## Criteria

### S1: o Admin exclui o grupo e ele some para todos (P1)

O Admin digita o nome em "Como jogamos", toca "Excluir grupo" e volta à lista sem o grupo; qualquer membro que abrir o grupo recebe "não existe".

**Acceptance Criteria**

1. WHEN o Admin ativo envia `DELETE /v1/groups/{groupId}` THEN a API SHALL responder 204 e gravar `deleted_at` = agora e `deleted_by_member_id` = o `MemberId` dele, sem apagar nenhuma linha de `groups.groups`, `groups.members`, `groups.invites`, `groups.group_settings`, `groups.member_levels` nem dos outros módulos
   - grupo com 1 Admin, 1 Co-admin e 8 jogadores → 204, 10 linhas de membro iguais antes e depois, exceto os convidados (critério 6)
2. IF quem chama é Co-admin, Placar ou Jogador ativo THEN a API SHALL responder 403 `groups.forbidden` e não gravar nada
   - Co-admin → 403; Jogador → 403; o grupo continua abrindo para todos
3. IF quem chama não é membro ativo, saiu, foi removido, o grupo não existe ou já foi excluído THEN a API SHALL responder 404 `groups.group-not-found`
   - o mesmo Admin repete o `DELETE` depois do 204 → 404; `groupId` de outro grupo → 404
4. IF o Admin foi rebaixado a Co-admin depois do filtro e antes da trava THEN a API SHALL responder 403 `groups.forbidden` e o grupo SHALL continuar vivo (quem age é julgado sob a trava, ADR 0040, D8)
5. WHEN o grupo é excluído THEN todo convite válido dele SHALL ganhar `revoked_at` igual a `deleted_at` na mesma transação, e a prévia e o aceite com o token SHALL responder 404 `groups.invite-invalid`
   - convite criado antes da exclusão → prévia 404 `groups.invite-invalid`; aceite 404 `groups.invite-invalid`; depois da restauração (S4), o mesmo token continua 404
6. WHEN o grupo é excluído THEN cada convidado ativo sem conta SHALL virar `removed` com `left_at` = `deleted_at`, e a linha dele em `groups.guests` SHALL ser apagada na mesma transação; o `MemberId` e as presenças dele em `sessions.attendances` ficam
   - grupo com 3 convidados → 0 linhas em `groups.guests` do grupo, 3 membros `removed`; membro com conta continua `active`
7. WHILE o grupo está excluído, toda rota com `{groupId}` (do Groups e dos módulos que autorizam por `IGroupMembership.FindActiveAsync`: Sessions, Matches) SHALL responder 404 `groups.group-not-found` a todos, inclusive ao Admin que excluiu
   - `GET /v1/groups/{id}` → 404; `GET .../members` → 404; `POST .../rounds` → 404; envio de eventos da quadra da rodada → 404; `POST .../leave` → 404
8. WHILE o grupo está excluído, `GET /v1/groups` SHALL não listá-lo para nenhum ex-membro
9. WHILE uma escrita do grupo segura a trava (papel, tipo, remover, sair, convidado, nota, convite, aceite, entrada pelo link `/r`) WHEN a exclusão chega THEN ela SHALL esperar; e WHEN a exclusão faz o commit primeiro THEN a escrita que esperava SHALL responder 404 `groups.group-not-found` sem gravar nada
   - teste de integração: segurar uma troca de papel, disparar a exclusão (espera), soltar → troca 200 e exclusão 204; ao contrário, exclusão primeiro → troca 404 e nenhuma linha mudada
10. IF um renomear chega depois do commit da exclusão THEN a API SHALL responder 404 `groups.group-not-found` (filtro) e, na corrida entre o filtro e o `UPDATE`, SHALL não mudar o nome (o `UPDATE` exige `deleted_at IS NULL`)
11. WHEN uma pessoa com vínculo num grupo excluído apaga a conta (`DELETE /v1/me`) THEN a API SHALL responder 204 e o `user_id` do membro dela no grupo excluído SHALL ficar nulo, como em qualquer grupo (ADR 0056, D2), sem a exceção "The person kept joining groups"
    - pessoa em 1 grupo vivo e 1 excluído → 204; nenhum `groups.members` com o `user_id` dela, nos dois grupos
12. WHEN o Admin abre "Como jogamos" (tela 18, `design/mvp/AjustesGrupo.dc.html`) THEN o app SHALL mostrar no fim da tela, depois de "Denunciar grupo", o botão "Excluir grupo" (variante `dangerOutline`, como "Denunciar grupo") e embaixo o texto "Some para todos os membros. As partidas continuam na cartinha de cada um."; Co-admin, Placar e Jogador SHALL não ver o botão
13. WHEN o Admin toca "Excluir grupo" THEN o app SHALL abrir o diálogo com o título "Excluir {nome do grupo}?", o texto "O grupo some do app para todos os membros, com as rodadas, os convites e o link da rodada. As partidas continuam contando na cartinha de cada jogador. Os nomes dos convidados sem conta são apagados. Não dá para desfazer pelo app.", o campo "Digite o nome do grupo para confirmar", o botão vermelho "Excluir grupo" (variante `danger`) e "Cancelar"
14. WHILE o texto digitado não confere com o nome do grupo (regra da pergunta 260), o botão "Excluir grupo" do diálogo SHALL ficar desativado
    - nome "Racha de Terça": "racha de terça " → ativo; "Racha de Terça" → ativo; "Racha de Terca" → desativado; "Racha" → desativado; "" → desativado
15. WHEN o Admin toca o botão ativo THEN o app SHALL enviar um único `DELETE` (o botão fica desativado e mostra o andamento enquanto espera) e, WHEN chega o 204, SHALL tirar o grupo do cache em memória e do persistido, buscar a lista de grupos de novo e ir para a lista de grupos, sem o grupo
16. IF o `DELETE` responde 404 `groups.group-not-found` THEN o app SHALL agir como no 204 (o grupo já não existe para ele)
17. IF o `DELETE` responde 403 `groups.forbidden` THEN o diálogo SHALL mostrar "Só o admin pode excluir o grupo." e o grupo SHALL continuar na tela
18. IF o aparelho está sem conexão ou o pedido falha na rede THEN o diálogo SHALL continuar aberto com o texto de sem conexão que o app já usa, sem enfileirar o pedido, e o Admin pode tocar de novo
19. WHEN o Admin toca "Cancelar" THEN o diálogo SHALL fechar e o texto digitado SHALL ser descartado

### S2: o grupo excluído para de responder em todo lugar (P1)

Link da rodada, notificações, contagens e bloqueios ignoram o grupo excluído; cartinha e exportação continuam com as partidas.

**Acceptance Criteria**

20. IF o código de um link `/r` é de uma rodada de grupo excluído THEN `POST /v1/round-links/resolve` e `POST /v1/round-links/attendance` SHALL responder 404 `sessions.round-link-invalid` (o mesmo de um código inexistente), sem `groupId` nem `roundId`, e ninguém SHALL entrar no grupo pelo link
21. WHEN alguém abre a página pública `/r/{code}` de uma rodada de grupo excluído THEN a página SHALL mostrar o estado de link inválido que já existe, sem o nome do grupo nem nomes de jogadores
22. WHILE o grupo está excluído, nenhum push SHALL ser enviado para rodada dele (`IMemberAccounts.FindUserOfActiveMemberAsync` devolve nulo para membro de grupo excluído), e a tarefa agendada que disparar depois SHALL terminar sem enviar
23. WHILE o grupo está excluído, `GET /v1/notifications` SHALL não listar as notificações dele e a contagem de não lidas SHALL não contá-las
    - 2 não lidas do grupo excluído e 1 de grupo vivo → lista com 1 item, `unread` 1
24. WHEN alguém está em 100 grupos ativos e um deles é excluído THEN criar grupo e aceitar convite SHALL voltar a funcionar (o teto conta só grupos vivos)
    - 100 ativos, 1 excluído → `POST /v1/groups` 201
25. IF a pessoa é o único Admin de um grupo excluído com outros membros com conta THEN `GET /v1/me/deletion-blockers` SHALL não listá-lo e `DELETE /v1/me` SHALL não ser bloqueado por ele
26. WHEN um ex-membro abre a cartinha (`GET /v1/me/stats`) THEN o vínculo no grupo excluído SHALL vir como inativo, com `groupName` nulo e `modality` nula, aparecer só se houver partida na temporada (a regra dos grupos de que a pessoa saiu), e os totais SHALL somar as partidas dele
    - 3 partidas no grupo excluído e 2 num grupo vivo → total 5; a linha do excluído aparece com o texto que o app já usa para grupo sem nome
27. WHEN a pessoa exporta os dados (`GET /v1/me/export`) THEN a seção `groups` SHALL trazer o vínculo no grupo excluído com `groupName: null`, e as seções de presenças, partidas e votos SHALL continuar com o que já traziam
28. WHILE o grupo está excluído, o painel do operador (`GET /v1/ops/metrics`) SHALL não mostrá-lo
29. The API SHALL ter um teste de guarda que reprova qualquer leitura do Groups que ignore a exclusão fora da lista fechada da door 3

### S3: quem estava com o grupo aberto (P2)

Os outros celulares descobrem a exclusão na próxima leitura, sem tela quebrada.

**Acceptance Criteria**

30. WHEN o celular de outro membro, com conexão, busca qualquer dado do grupo excluído (grupo, membros, configuração, rodadas, rodada) THEN o app SHALL tirar o grupo do cache em memória e do persistido, buscar a lista de novo e mostrar o mesmo estado que já mostra para um grupo de que a pessoa foi removida
31. WHILE o celular de outro membro está sem conexão, o grupo em cache SHALL continuar visível como hoje; na primeira leitura com conexão, vale o critério 30
32. WHILE a quadra está ao vivo no celular do placar, WHEN o grupo é excluído THEN a próxima sincronização SHALL parar com o aviso "não encontrado" que já existe, sem repetir o envio, e os eventos SHALL ficar no aparelho
33. WHEN o Admin exclui o grupo no próprio celular THEN o app SHALL esquecer as sessões de quadra locais daquele grupo, como já faz na exclusão de conta (`forget-court-on-deletion`)

### S4: restauração pelo suporte e documentação (P2)

34. The repository SHALL ter `docs/operacao/restaurar-grupo.md` com o SQL de achar o grupo excluído pelo id e de restaurá-lo (`UPDATE groups.groups SET deleted_at = NULL, deleted_by_member_id = NULL WHERE id = @id AND deleted_at IS NOT NULL`), o que não volta (nomes dos convidados, convites: o admin gera um link novo) e o risco do teto de 100 grupos; um teste de integração SHALL rodar o mesmo SQL e conferir que `GET /v1/groups/{id}` volta a dar 200 para os membros com conta, com as rodadas de volta
35. WHEN a S4 termina THEN o ADR 0089, `docs/dominio/grupos.md` (rota, permissão `DeleteGroup`, ciclo de vida), `docs/seguranca/dados-pessoais.md` (linhas 43, 44 e 47), `docs/seguranca/lgpd-checklist.md` (linha 42), `docs/seguranca/modelo-de-ameacas.md` (rota destrutiva nova), `docs/ideias.md` (linha 19: "apagar grupo" sai), `.specs/STATE.md` (AD-006) e `docs/estado/perguntas.md` (258 a 263) SHALL estar atualizados

## Out of scope

| Excluded | Why |
| --- | --- |
| Desfazer no app | Resposta 2 do Gabriel: "não há desfazer no app" |
| Expurgo depois do prazo (nome, notas, configuração, local das rodadas) | Depende da pergunta 259; vira tarefa nova (proposta E6.11) no passo `retention-cleanup` do ADR 0086 |
| Reexcluir grupos depois de restaurar um backup | O `reapply-deletions` (ADR 0087) só refaz exclusões de conta; um grupo excluído depois do dump volta com o backup. Registrar como risco no `backup.md` e decidir com a pergunta 259 |
| Cancelar rodadas ou fechar a quadra no Sessions e no Matches | Recomendação da pergunta 258: o grupo some e volta inteiro; escrever em outro módulo pediria um evento que o Groups não tem |
| Avisar os membros por push ou notificação | Não foi pedido; um aviso levaria o nome do grupo para fora do app |
| Transferir a propriedade e banir | Continuam em `ideias.md:19` |
| Web (`apps/web`) | A web não administra grupos; só a página `/r`, coberta pelo critério 21 |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Lugar do botão | Fim da tela 18, depois de "Denunciar grupo", `dangerOutline` com texto de ajuda, como o item destrutivo que já existe ali | A tela 18 do design não desenha item destrutivo; o brief do orquestrador põe o botão em "Ajustes do grupo" | n |
| Quem vê o botão | Só o Admin; os outros papéis não veem a linha | Resposta 1: "só o Admin" | y |
| Confirmação no servidor | Só no app; o `DELETE` não tem corpo | ADR 0056, D4 (mesma escolha da conta) e door 4 | n |
| Membros com conta na exclusão | Continuam `active` no banco; o grupo é que fica invisível | É o que permite a restauração trazer todos de volta | n |
| Notas dos membros, configuração e denúncias | Ficam até o expurgo (pergunta 259) | Necessárias para restaurar; não aparecem para ninguém | n |
| Exportação | `groupName: null` e o `status` gravado, sem campo novo (a forma da seção não muda e o `version` fica 1) | Mesma regra do grupo de que a pessoa saiu | n |
| Teto de 100 grupos na restauração | A restauração pode deixar alguém com mais de 100 grupos ativos; aceito | Caso raro; o teto barra só entradas novas | n |
| Corrida da configuração e do Sessions | Um `PATCH` de configuração ou uma escrita de rodada que já passou do filtro pode gravar logo depois da exclusão; aceito, porque nada aparece para ninguém | Essas escritas têm a própria trava (ADR 0041, D5; ADR 0043), não a do grupo | n |

**Open questions:**

- **258 · Rodada aberta ou quadra ao vivo na hora da exclusão** (`blocks` S1): (1) não bloqueia: rodada e quadra somem com o grupo e voltam na restauração; a quadra para com o aviso "não encontrado" que já existe; (2) bloqueia enquanto houver quadra ao vivo; (3) bloqueia enquanto houver rodada futura. **Recomendação: 1** (é o que "some do app" diz; as opções 2 e 3 deixam o admin preso a uma tarefa de outra pessoa).
- **259 · Prazo do grupo excluído (LGPD)** (`blocks go-live`, não trava S1 a S3): (1) 60 dias, a mesma retenção da marca de exclusão de conta; depois, a limpeza por retenção apaga o nome, as notas, a configuração e o local das rodadas, e o suporte já não restaura (tarefa nova E6.11); (2) 30 dias; (3) enquanto existir, como hoje (pergunta 200). **Recomendação: 1.**
- **260 · Quando o nome "confere"** (`blocks` S1): (1) ignora espaços nas pontas e maiúsculas e minúsculas, como o "EXCLUIR" da tela 30b; acentos e emojis precisam estar; (2) exatamente igual; (3) ignora também os acentos. **Recomendação: 1.**
- **261 · Login recente para excluir o grupo** (`blocks` S1): (1) não, digitar o nome basta; (2) sim, os 5 minutos da exclusão de conta, com a mesma reautenticação. **Recomendação: 1** (o grupo pode ser restaurado; a conta não).
- **262 · Como o suporte restaura** (`open`, S4): (1) SQL documentado em `docs/operacao/restaurar-grupo.md`, testado na integração; (2) comando `restore-group --id` no executável da API (padrão AD-004). **Recomendação: 1 no piloto**; o comando entra se a restauração virar rotina.
- **263 · Como o grupo excluído aparece na cartinha** (`open`, S2): (1) como um grupo de que a pessoa saiu: sem nome, só com partida na temporada, contando nos totais; (2) com o nome e a marca "excluído"; (3) só nos totais, sem linha. **Recomendação: 1** (o nome é dado do grupo, que deixou de existir para todos).

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| `design/mvp/AjustesGrupo.dc.html` termina no bloco "MVP do dia", sem item destrutivo | Botão "Excluir grupo" (só Admin) e texto de ajuda no fim da tela, depois de "Denunciar grupo" (que também não está no design, E6.6) | n - pendente; vira AD-007 quando o Gabriel aprovar o plano |

## Sources

- Pedido e respostas do Gabriel, 29/11/2026 - binding - `.specs/features/E6.10/request.md`
- `design/mvp/AjustesGrupo.dc.html` (tela 18) - binding - onde o botão entra
- ADR 0040 (D4, D8, D9), ADR 0056 (D2, D3, D4, D7, D8), ADR 0070, ADR 0086, ADR 0087, `docs/dominio/grupos.md` - binding - autorização, trava, exclusão de conta, link `/r`, retenção

## Test plan

**Domínio (xUnit, `Group.Delete`):** Admin → `GroupChange` com a marca, convites válidos revogados (o revogado e o expirado ficam como estão), convidados `removed` e na lista `RemovedGuests`; Co-admin, Placar, Jogador → `groups.forbidden`; quem age inativo ou de outro grupo → `groups.group-not-found`; grupo sem convites nem convidados → `GroupChange` com só a marca (nunca `IsEmpty`); grupo que já ficou sem Admin (E3.16) → ninguém exclui. Tabela de permissões escrita à mão ganha a linha `DeleteGroup` (só Admin).

**Integração (Postgres real):** critérios 1 a 11 e 20 a 29; as duas ordens da corrida do critério 9 (troca de papel, aceite de convite, entrada pelo `/r`); exclusão de conta com vínculo em grupo excluído (critério 11, sem a exceção depois de 3 passadas); restauração pelo SQL (critério 34); teste L1 dos logs.

**Teste de guarda (S2):** toda chamada de `IgnoreQueryFilters()` no módulo Groups está na lista fechada; uma consulta nova sem o filtro reprova. Teste de guarda de rotas do ADR 0040, D4: a rota nova declara exatamente uma permissão.

**App (Vitest):** seletor do nome (os 5 exemplos do critério 14, mais emoji e espaço no meio); reducer do diálogo (aberto, digitando, enviando, erro, fechado; enviar duas vezes manda um pedido só); mutação (204 e 404 → efeito `deleteGroup` e navegação; 403 → texto; sem rede → texto e diálogo aberto); efeito de cache `deleteGroup` na tabela golden de `policies.test.ts`; `groupGoneEffects` com as chaves de rodada e de configuração; visibilidade do botão por papel; esquecer a quadra local do grupo.

**Emulador:** tela 18 como Admin (botão, diálogo, botão ativo só com o nome) e como Co-admin (sem botão); depois da exclusão, a lista sem o grupo; um segundo usuário com o grupo aberto vê o estado de grupo removido.

**Sabotagens sugeridas ao testador:** tirar `DeleteGroup` do Admin; dar `DeleteGroup` ao Co-admin; tirar o `AND deleted_at IS NULL` da trava; tirar o filtro de `MemberRow`; trocar a trava da exclusão de conta pela trava comum; não revogar os convites; não apagar `groups.guests`.

## Risks

- **Exclusão de conta quebrada pela trava nova** (alto): se `LockGroupsOfAsync` usar a trava que ignora grupo excluído, o `JoinedMeanwhileAsync` acha o membro num grupo não travado e a exclusão de conta lança exceção depois de 3 passadas, deixando o `user_id` gravado (falha de LGPD). Por isso a variante da door 2 e o critério 11 estão na S1.
- **Filtro global novo** (médio): o EF aplica o filtro em `Include` e junções, e uma leitura que precisava do grupo excluído some sem erro. O teste de guarda e a lista fechada da door 3 seguram; o revisor confere cada `IgnoreQueryFilters()`.
- **Parte 1 em produção sem a Parte 2** (médio): com só a S1, o link `/r` ainda resolve ids (sem deixar entrar, porque a trava recusa) e o push de lembrete ainda sai. Recomendação: não publicar a API entre as duas partes, ou fazer as duas antes do próximo deploy.
- **Backup restaurado traz o grupo de volta** (baixo): ver Out of scope.
- **Exclusão por engano** (baixo): o nome digitado segura; o suporte restaura dentro do prazo, menos os nomes dos convidados e os links.
- **Superfície de ataque:** rota destrutiva nova, só para o Admin, julgada sob a trava; IDOR coberto pelo filtro por `(groupId, userId)`; sem corpo, sem dado pessoal na resposta nem no log. Entra no `modelo-de-ameacas.md`.

## Partes e tamanho

Estimativa de cerca de 2.500 linhas alteradas no total (a migração com o *designer* e o *snapshot* do EF sozinhos passam de 500), acima do corte de 1.500. Duas partes, cada uma um PR:

- **Parte 1 = S1** (cerca de 1.500 linhas): migração, permissão, `Group.Delete`, rota, trava, filtro global e as leituras do filtro de acesso, da lista e do detalhe, a variante da trava na exclusão de conta, e o app (API, mutação, diálogo, textos). `revisor` e `revisor-seguranca` separados. Desenvolvedor Opus (tarefa sensível).
- **Parte 2 = S2 + S3 + S4** (cerca de 1.000 linhas): leituras restantes, Sessions e Notifications, cartinha e exportação, teste de guarda, app dos outros celulares, restauração e documentos. Um único Opus revisa as duas coisas.
