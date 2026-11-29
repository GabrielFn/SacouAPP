# E6.12 · Revisão do fluxo de grupo para o admin

**Approved**: <a escrever quando o Gabriel aprovar - AAAA-MM-DD - user: "palavras dele">
**Settled mid-build:** none
**Review:** <a escrever quando a revisão for enviada>
**Fix pass:** <a escrever quando a correção for feita>

> **Depende do Gabriel antes do código.** Parte 1A: a S1 depende da 265, a S2 da 272 (muda a resposta da pergunta 48), a S3 da 266. Parte 1B: a S4 depende da 275, a S5 da 273, a S6 da 274. Parte 2: a S7 depende da 267, 269 e 270, a S8 da 268 e da 274, a S9 da 276. Perguntas no fim do arquivo, cada uma com a recomendação. A resposta 264 (o admin escolhe o tipo no convite) está fechada e não muda.

## Problem

Hoje, para quem organiza um racha e nunca abriu o app:

- Ao tocar "Criar grupo", o app pula direto para "Nova rodada" (`afterCreateGroupHref`, `apps/mobile/src/features/groups/navigation.ts:52`, decisão da pergunta 48). O primeiro "compartilhar no WhatsApp" que o admin vê é o da rodada, e não o convite do grupo; é daí que nasce a mistura entre os dois links.
- Tocar no cartão do grupo (tela 17) abre só as rodadas do grupo. Membros, convite e "Como jogamos" só aparecem como links pequenos no rodapé do cartão, e a tela de rodadas não tem caminho para nenhum deles. O convite do grupo só existe no rodapé da tela Membros. O Gabriel procurou os membros depois de alguém aceitar o convite e só achou a lista da rodada.
- Quem aceita o convite do grupo entra sempre avulso (`Group.Join`, `GroupMember.Joining` e `Return` com `MemberType.DropIn`), e o texto da 19d diz "como jogador. Você muda o papel depois", quando o que importa é o tipo. A tela 19 abre na aba "Mensalistas (0)", com "Ninguém aqui ainda.", e o topo diz "2 membros": para o admin, o convite "não funcionou".
- A mesma palavra aponta para coisas diferentes. "Convite" é o link do grupo (aba "Convites"), a pessoa sem conta da rodada ("Convidado sem conta", "Adicionar convidado") e a página da rodada (`/r` mostra "Convite do grupo", porque `/r` e `/c` usam a mesma constante `WebTexts.BrandTag`). "Mandar no WhatsApp" é o texto visível dos dois botões, o do grupo e o da rodada.
- O admin não tem "Vou" na própria rodada: para entrar na lista, ele usa "Adicionar quem confirmou no WhatsApp" e se adiciona como "Você".
- Não existe lugar com os ajustes do grupo. O nome não se muda pelo app (a rota `PATCH /v1/groups/{groupId}` existe, mas nenhuma tela a usa); dia, horário e local ficam dentro de "Como jogamos", que parece só regra de jogo; "Sair do grupo" está escondido no ⋯ da própria linha em Membros.

Evidência: a mensagem do Gabriel em `request.md` e o percurso no emulador (`percurso.md`, tropeços T1 a T13, capturas em `capturas/`). Nenhum dado de uso.

**Quando sair:** quem cria um grupo cai na tela do grupo, com "1. Chamar a galera para o grupo" e "2. Marcar a primeira rodada". Quem toca no grupo vê no topo "Membros" (com o número de pessoas) e "Como jogamos" e, se organiza, "Convidar para o grupo"; no fim, "Ajustes do grupo" com o nome e "Sair do grupo". A tela de membros mostra todo mundo numa lista só, separada em Mensalistas, Avulsos e Jogadores sem conta. Ao gerar o convite, o admin escolhe se quem entrar vira mensalista ou avulso, e a pessoa aparece na seção certa. O admin responde "Vou" na própria rodada como qualquer jogador. Cada coisa tem um nome só: "convite" é sempre do grupo, "link da rodada" é sempre da rodada. Nenhuma função some: as que mudam de lugar estão na tabela "Para onde foi cada função".

## Shape

Reaproveita as telas e rotas que existem (rodadas do grupo, 18, 19, 19c, 19d, 06, a página `/c`, `POST/GET /v1/groups/{groupId}/invites`, prévia e aceite, `PATCH /v1/groups/{groupId}`, `PUT /rounds/{roundId}/attendance/me`, sair do grupo), sem tela nova e sem rota nova; só acrescenta o tipo ao convite. As regras que mudam um resultado rodam onde os testes alcançam: o tipo de quem entra no agregado `Group` (xUnit, `Sacou.Modules.Groups.Tests`); as seções e contagens da 19, os atalhos e o cartão "Grupo criado" da tela do grupo, a presença do admin e o link guardado por tipo em seletores e fluxos puros do app (Vitest); o texto da prévia e os rótulos das páginas no reducer e na view de `apps/web` (Vitest) e nos testes das páginas Razor (xUnit).

1. "Criar grupo" (05) -> `leaveWizardForNewRound` (exists, vira "sair para o grupo") -> `afterCreateGroupHref` (exists) passa a apontar para a tela do grupo, não para "Nova rodada".
2. Toque no cartão (17) ou fim do assistente -> `GroupRoundsScreen` (exists, vira "tela do grupo") - lê `useGroup` (exists, `name`, `activeMembers`, `role`) e `useGroupRounds` (exists); `groupFirstSteps` (new, puro) decide o cartão "Grupo criado" só desses dois dados; mostra os atalhos, as rodadas e a seção "Ajustes do grupo".
3. "Nome do grupo" -> folha de nome (new, reducer próprio) -> `SacouApi.renameGroup` (exists, sem tela até hoje) -> efeito de cache do grupo e da lista de grupos. "Sair do grupo" -> `leaveGroupMutation` (exists, a mesma da 19c).
4. "Membros" -> `MembersScreen` (exists) - lê `listMembers` (exists) e agrupa por `membersSections` (new, puro) em Mensalistas, Avulsos e Jogadores sem conta; sem abas; a linha toda abre a 19c.
5. Tela 06 do admin -> `AdminRoundScreen` (exists) ganha o cartão "Sua presença" de `playerPresence` (exists) e responde por `model.respond` (exists, `PUT /rounds/{roundId}/attendance/me`); o rodapé continua com "Abrir quadra" e "Sortear times".
6. "Convidar para o grupo" -> `InviteScreen` (exists) - o reducer guarda o tipo escolhido; `openInviteLink(deps, groupId, memberType)` (exists, ganha o tipo) lê `InviteLinkStore` por grupo e tipo (door 3) e confere em `listInvites` que o convite ainda vale e tem o mesmo tipo; senão chama `createInvite(groupId, memberType)`.
7. `POST /v1/groups/{groupId}/invites { memberType }` (exists, door 2) -> `CreateInviteHandler` (exists) -> `Group.CreateInvite` (exists) - confere `ManageInvites` e, para `regular`, também `ChangeMemberType`; persiste `GroupInvite.MemberType` em `groups.invites.member_type` (door 1).
8. Pessoa abre `/c#token` (rótulo "Convite do grupo") -> `POST /v1/invites/preview` (exists) devolve também `memberType` -> a página mostra "14 membros · você entra como mensalista".
9. `POST /v1/invites/accept` (exists) -> `Group.Accept` (exists) -> `Join(person, invite.MemberType, ...)` (door 4): nova ou volta com o tipo do convite, sempre `Player`; ativo fica como está; removido 403.
10. Link da rodada: a página `/r` ganha o rótulo "Lista da rodada" (`WebTexts`, exists); `Group.JoinAsDropIn` (exists) passa `DropIn` ao mesmo `Join`; nada muda para quem entra pelo `/r`.
11. out: a 19 relê os membros ao abrir (`refetchOnMount: "always"` só nessa tela) e mostra a pessoa na seção do tipo dela; a tela do grupo perde o cartão "Grupo criado" quando chega o segundo membro ou a primeira rodada.

```mermaid
sequenceDiagram
    participant W5 as Assistente (05)
    participant T as Tela do grupo
    participant A as App (19d)
    participant S as InviteLinkStore
    participant API as Groups API
    participant G as Group (agregado)
    participant C as Página /c
    W5->>T: 1. grupo criado
    T->>T: 2. groupFirstSteps(activeMembers, rodadas)
    T->>A: 2. "Convidar para o grupo"
    A->>S: 6. read(groupId, memberType)
    A->>API: 6. GET invites (confere id e tipo)
    A->>API: 7. POST invites { memberType }
    API->>G: 7. CreateInvite(actor, type)
    G-->>API: 7. invite com member_type
    API-->>A: 7. 201 { inviteId, token, expiresAt, memberType }
    C->>API: 8. POST invites/preview { token }
    API-->>C: 8. { groupName, activeMembers, alreadyMember, memberType }
    C->>API: 9. POST invites/accept { token }
    API->>G: 9. Accept -> Join(person, invite.MemberType)
    API-->>C: 9. 201 { groupId, memberId } ou 200
    T->>API: 11. GET members (refetch ao abrir a 19)
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | "Membro novo entra avulso" passa a ser "membro novo entra com o tipo do caminho": o tipo do convite pelo `/c`, avulso pelo `/r`, avulso para quem cria o grupo e para o jogador sem conta. Quem decide hoje: `GroupMember.Joining`, `GroupMember.Return`, `Group.Join` |
| domain | `GroupInvite` ganha `MemberType`. Quem lê o convite: `Group.Accept`, `RevokeInvitesOfPowerless` (não muda: perder `ManageInvites` revoga qualquer tipo), a lista e a prévia |
| navegação | `afterCreateGroupHref` deixa de apontar para `createRoundHref` (resposta da pergunta 48, E4.6) e aponta para a tela do grupo; quem lê: `leaveWizardForNewRound` e o teste `round-detail.test.ts:268` |
| textos | `WebTexts.BrandTag` vira dois rótulos (página `/c` e página `/r`); quem lê: `Invite.cshtml:50` e `Round.cshtml:52`. "Convidado" vira "jogador sem conta" nos textos do app, sem mudar o nome `guest` no código |
| stored data | `groups.invites.member_type`, `NOT NULL DEFAULT 'drop_in'`: os convites que já existem ficam avulso, que é o que eles fazem hoje (backfill pela própria migração) |
| stored data (aparelho) | Link guardado no `expo-secure-store`: o avulso continua na chave de hoje (`sacou.invite.<groupId>`), o mensalista ganha `sacou.invite.<groupId>.regular`. Nada a migrar |
| readers | Tela do grupo (cartão "Grupo criado", atalhos, "Ajustes do grupo"), 19 (seções), 19d (tipo e "Links valendo"), 06 (presença do admin e nome do botão do link), tela "Nova rodada" (nome do botão de publicar), 21 e 21b (jogador sem conta), Início (texto sem rodada), páginas `/c` e `/r`, `docs/dominio/grupos.md`, `docs/dominio/glossario.md`, contrato OpenAPI e tipos gerados do app |

```mermaid
erDiagram
    GROUPS ||--o{ MEMBERS : "tem"
    GROUPS ||--o{ INVITES : "tem"
    MEMBERS ||--o{ INVITES : "criou"
    INVITES ||--o{ MEMBERS : "admite com member_type"
```

New: a coluna `invites.member_type` e a regra "o convite define o tipo de quem entra". One-way constraints: `member_type` `NOT NULL`, `CHECK (member_type IN ('regular','drop_in'))` (door 1).

```mermaid
stateDiagram-v2
    [*] --> GrupoCriado : "Criar grupo" (1 membro, 0 rodadas)
    GrupoCriado --> Normal : primeiro aceite (2+ membros)
    GrupoCriado --> Normal : primeira rodada criada
    Normal --> Normal : membros saem (o cartão não volta se houver rodada)
```

O cartão "Grupo criado" não tem estado guardado: ele aparece enquanto `activeMembers == 1` e o grupo não tem nenhuma rodada (de qualquer estado), e some sozinho.

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `POST /v1/groups/{groupId}/invites` | corpo opcional `{ memberType: "regular" \| "dropIn" }`; sem corpo ou sem o campo = `dropIn` | `{ inviteId, token, expiresAt, memberType }` | `201`; `400` (valor desconhecido, `null`, campo a mais); `403 groups.forbidden`; `404 groups.group-not-found`; `409 groups.invite-limit`; `429` | Admin e Co-admin (`ManageInvites`; `regular` também exige `ChangeMemberType`, hoje os mesmos papéis). Placar e Jogador: 403. Não membro: 404 |
| `GET /v1/groups/{groupId}/invites` | nada | item ganha `memberType` | `200`; `403`; `404` | `ManageInvites` |
| `POST /v1/invites/preview` | `{ token }` | ganha `memberType` | `200`; `404 groups.invite-invalid`; `403 identity.user-not-registered` | usuário registrado com o token |
| `POST /v1/invites/accept` | `{ token }` | igual | igual; o tipo de quem entra muda | usuário registrado com o token |

`PATCH /v1/groups/{groupId}`, `PUT /rounds/{roundId}/attendance/me` e a saída do grupo não mudam de assinatura: só ganham um caminho no app.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Coluna do tipo no convite | `ALTER TABLE groups.invites ADD member_type text NOT NULL DEFAULT 'drop_in'`, `CHECK ck_invites_member_type (member_type IN ('regular','drop_in'))` montado de `ColumnValues`; `InviteRow.MemberType`; `GroupInvite.MemberType` | Tabela de "convite por tipo" ou dois convites fixos por grupo: o convite já é a unidade revogável, e o limite de 20 já conta por convite |
| 2. Contrato de criação | Corpo opcional `{ memberType }`; ausente = `dropIn`; `memberType` na resposta, na lista e na prévia | Campo obrigatório: o app que já está no teste interno da Play manda `POST` sem corpo e passaria a receber 400 até atualizar |
| 3. Chave do link no aparelho | `sacou.invite.<groupId>` = avulso (a de hoje); `sacou.invite.<groupId>.regular` = mensalista; o índice continua por grupo e `clearAll` apaga as duas | Uma chave só com o tipo no JSON: trocar de tipo apagaria o outro link, e o admin geraria um convite novo a cada troca, enchendo os 20 |
| 4. Regra do tipo na entrada | `Group.Join(person, MemberType type, personActiveGroups, now)`, chamado por `Accept` com `invite.MemberType` e por `JoinAsDropIn` com `MemberType.DropIn`; `GroupMember.Joining(user, type, now)` e `Return(type, now)`; ativo nunca muda | Mudar o tipo do membro ativo que aceita de novo: o mesmo link viraria uma forma de rebaixar mensalista ou de promover avulso sem o admin ver |

- Nothing else in this change is hard to reverse. O destino depois de criar o grupo, o cartão "Grupo criado", a presença do admin e os nomes dos textos se revertem numa refatoração. As doors 1 e 4 vão para um ADR novo (**ADR 0090**, "Tipo no convite do grupo e tela do grupo"; a 0089 é da E6.10), com uma nota no ADR 0040 (D9 e D10), no ADR 0049 (D6 e D7) e no ADR 0070 (D2, D8: os rótulos das páginas), e para `.specs/STATE.md` quando o plano for aprovado.

## Para onde foi cada função

| Função | Onde estava | Onde fica |
| --- | --- | --- |
| Primeiro passo depois de criar o grupo | Tela "Nova rodada", aberta sozinha | Tela do grupo com o cartão "Grupo criado": "Convidar para o grupo" e "Nova rodada" (pergunta 272). "Nova rodada" continua também no "+ Nova rodada" do topo |
| Abrir Membros | Link "Membros" no rodapé do cartão (17), só para quem organiza | Continua no rodapé **e** ganha o atalho "Membros" no topo da tela do grupo, para todos |
| Abrir Como jogamos | Rodapé do cartão (17) e engrenagem da 06 | Continua nos dois **e** ganha o atalho no topo da tela do grupo, com "Regras, dia, horário e local" |
| Convidar | Botões "Convidar por link" e "QR do grupo" no fim da 19 | Um botão "Convidar para o grupo" no fim da 19, na tela do grupo e no cartão "Grupo criado" (quem organiza); o QR continua dentro da 19d |
| Lista de convites e "Revogar" | Aba "Convites" da 19 | Seção "Links valendo" no fim da 19d (pergunta 266). Até a Parte 2, a 19d sem a lista; a aba some só com a S3, e "Revogar" de outro link volta na S8: na Parte 1A, "Desativar este link e gerar outro" continua revogando o link mostrado |
| Mudar mensalista × avulso | Folha 19c, pelo ícone ⋯ | Igual (19c), e também tocando na linha; a seção diz o tipo e um aviso confirma a troca |
| Mudar o nome do grupo | Nenhum lugar no app (só a rota) | "Ajustes do grupo", no fim da tela do grupo (Admin e Co-admin; pergunta 275) |
| Sair do grupo | ⋯ da própria linha na 19 (19c) | Continua na 19c **e** em "Ajustes do grupo" |
| Excluir grupo (E6.10) e Denunciar grupo (E6.6) | Fim da 18 | "Ajustes do grupo" (pergunta 276, S9, depois do merge da E6.10); a 18 fica só com as regras |
| "Vou" do admin na própria rodada | Folha 21: "Adicionar quem confirmou no WhatsApp" → "Você" | Cartão "Sua presença" na 06 (pergunta 273); a folha 21 continua podendo adicionar o próprio admin |
| Link da rodada | Botão "Mandar no WhatsApp" na 06 e "Publicar e compartilhar no WhatsApp" em "Nova rodada" | Mesmos lugares, com os nomes "Mandar link da rodada" e "Publicar e mandar link da rodada" e uma linha explicando |
| Adicionar pessoa sem conta à rodada | "Adicionar convidado" (21, 21b) | Mesmo lugar, com o nome "Adicionar jogador sem conta" (pergunta 274) |

## Glossário da interface

Um nome para cada coisa, em todo texto do app e das páginas. Entra em `docs/dominio/glossario.md`, numa seção "Palavras da interface" (critério 57). Os nomes do código (`GroupInvite`, `guest`, `round link`) não mudam.

| Coisa | Nome na interface | Nunca chamar de | Onde aparece |
| --- | --- | --- | --- |
| Link `/c` e QR que põem a pessoa no **grupo** | **convite do grupo**; o verbo é "convidar" | "link da rodada", "lista" | 19d, tela do grupo, 19, página `/c` (rótulo "Convite do grupo") |
| Link `/r` que põe a pessoa na **lista de uma rodada** | **link da rodada** | "convite" | 06, "Nova rodada", página `/r` (rótulo "Lista da rodada") |
| Quem vai a uma rodada | **lista da rodada** (confirmados, espera) | "membros" | 06, 26, 21, página `/r` |
| Pessoa do grupo | **membro** | "jogador" como sinônimo de membro | tela do grupo, 19 |
| Admin, Co-admin, Placar, Jogador | **papel** | "tipo" | 19, 19c |
| Mensalista ou avulso | **tipo** | "papel" | 19, 19c, 19d, `/c` |
| Pessoa da rodada sem conta no Sacou | **jogador sem conta** | "convidado" | 21, 21b, 19 (seção) |
| Nome, sair e excluir | **Ajustes do grupo** | "Configurações" (é da aba Eu) | tela do grupo |
| Regras do jogo, dia, horário e local | **Como jogamos** | "Ajustes" | tela 18 |

## Interface

### Tela do grupo (hoje "Rodadas do grupo", sem desenho no `design/mvp`, ADR 0075)

```
 ‹  Racha de terça                    [ + Nova rodada ]
    Você é admin
 ┌ Grupo criado. Agora: ─────────────────────────┐   (só com 1 membro e nenhuma rodada;
 │ 1. Chamar a galera para o grupo               │    só Admin e Co-admin)
 │    [ Convidar para o grupo ]                  │
 │ 2. Marcar a primeira rodada                   │
 │    [ Nova rodada ]                            │
 └───────────────────────────────────────────────┘
 ┌──────────────────────┐ ┌──────────────────────┐
 │ 👥 Membros            │ │ ⚙ Como jogamos        │
 │ 14 no grupo           │ │ Regras, dia, horário  │
 │                       │ │ e local               │
 └──────────────────────┘ └──────────────────────┘
 [ 🔗 Convidar para o grupo ]          (só Admin e Co-admin, fora do cartão acima)
 Próximas
   Ter 3/12 · 20h30 · 12/14 · 1 na espera
 Recentes
   ...
 AJUSTES DO GRUPO
   Nome do grupo        Racha de terça   ›     (Admin e Co-admin)
   Sair do grupo                         ›
   Excluir grupo                         ›     (Admin, S9)
   Denunciar grupo                       ›     (S9)
```

### Tela 19, Membros (`design/mvp/Membros.dc.html`, com as diferenças das perguntas 266 e 274)

```
 ‹  Racha de terça · você é admin
 Membros   14 no grupo
 Joao agora é mensalista.                          (depois de uma troca na 19c)
 [! 3 notas para confirmar. ... Revisar]          (Admin e Co-admin)
 🔒 A nota é usada no sorteio. Só admins veem.
 MENSALISTAS (9)
   (JO) João  [Admin]   Ponteiro · mensalista · você      3,5  ⋯
   ...
 AVULSOS (4)
   (DA) Davi  [Jogador] Central · avulso                  3,0  ⋯
 JOGADORES SEM CONTA (1)
   (LE) Léo   [Sem conta] Ponteiro · avulso · entrou pelo WhatsApp  ⋯
 ───────────────────────────────────────────────
 [ 🔗 Convidar para o grupo ]                      (Admin e Co-admin)
```

### Tela 19d, Convidar para o grupo (`design/mvp/Convidar.dc.html` mais o tipo, Parte 2)

```
 ‹  Racha de terça · membros
 Convidar para o grupo
 Quem entrar por este link fica no grupo e vê todas as rodadas.
 Entra como   ( Mensalista ) ( Avulso )       (só com mensalistas ligado)
 Mensalista tem prioridade na lista de cada rodada.
                [  QR  ]
 Mostre na quadra para quem chegou.
 [ sacou.app/c#K7fQ2x…                 Copiar ]
 [ 🔗 Mandar convite no WhatsApp ]
   Desativar este link e gerar outro
 O link vale até você desativar.
 LINKS VALENDO (2)
   Mensalista · criado em 12 nov · 3 entradas   [Revogar]
   Avulso · criado em 2 nov · 1 entrada         [Revogar]
 Só para uma rodada? Mande o link da rodada, na tela da rodada.
```

Na Parte 1, antes do tipo existir, a 19d só troca o título, a frase de cima (critério 42) e o botão do WhatsApp.

### Tela 06 do admin (sem desenho do cartão no `design/mvp`; o cartão é o da 26)

```
 ‹  Você é admin                                   Copiar lista
 Racha de terça · Ter 3/12 · 20h30
 ┌ Sua presença ─────────────────────────────────┐
 │ Você ainda não respondeu.                     │   (os mesmos estados da 26)
 │ [ VOU ]  [ NÃO VOU ]                          │
 └───────────────────────────────────────────────┘
 Ver a lista de 12/14 confirmados
 [ ↗ Mandar link da rodada ]
 Quem tocar VOU entra na lista desta rodada e no grupo, como avulso.
 [ + Adicionar quem confirmou no WhatsApp ]
 ─────────────────────────────────────────────── rodapé
 [ Abrir quadra ]  [ Sortear times ]
```

### Página `/c` e página `/r`

```
 Sacou · Convite do grupo          Sacou · Lista da rodada
 Racha de terça                    Racha de terça · Ter 3/12 · 20h30
 14 membros · você entra como      ...
 mensalista
 [ ENTRAR NO GRUPO ]
```

### Textos pt-BR (novos ou trocados)

| Chave sugerida | Texto |
| --- | --- |
| `groupRounds.firstSteps.title` | "Grupo criado. Agora:" |
| `groupRounds.firstSteps.invite` / `round` | "1. Chamar a galera para o grupo" / "2. Marcar a primeira rodada" |
| `groupRounds.firstSteps.newRound` | "Nova rodada" |
| `groupRounds.membersShortcut` / `membersCount(n)` | "Membros" / "1 no grupo", "14 no grupo" |
| `groupRounds.settingsShortcut` / `settingsHint` | "Como jogamos" / "Regras, dia, horário e local" |
| `groupRounds.roleLine` | "Você é admin", "Você é co-admin", "Você é placar", "Você é jogador" (de `members.roleInHeader`) |
| `groupRounds.adjustments.title` | "Ajustes do grupo" |
| `groupRounds.adjustments.name` / `nameLabel(nome)` | "Nome do grupo" / "Nome do grupo: Racha de terça. Mudar" |
| `groupRounds.adjustments.leave` | "Sair do grupo" |
| `groupRounds.rename.title` / `field` / `save` / `cancel` | "Nome do grupo" / "Nome" / "Salvar" / "Cancelar" |
| `members.inviteToGroup` (rodapé da 19, tela do grupo, cartão) | "Convidar para o grupo" |
| `members.count(n)` | "1 no grupo", "14 no grupo" |
| `members.sections.regular(n)` / `dropIn(n)` / `noAccount(n)` | "Mensalistas (9)" / "Avulsos (4)" / "Jogadores sem conta (1)" |
| `members.sections.noRegular` | "Ninguém é mensalista ainda. Toque na pessoa para mudar." |
| `members.typeChanged(nome, tipo)` | "Joao agora é mensalista." / "Joao agora é avulso." |
| `invite.title` | "Convidar para o grupo" |
| `invite.intro` (Parte 1) | "Quem abrir o link ou ler o QR entra no grupo como avulso. Você muda para mensalista em Membros." |
| `invite.intro` (Parte 2) | "Quem entrar por este link fica no grupo e vê todas as rodadas." |
| `invite.whatsapp` | "Mandar convite no WhatsApp" |
| `invite.typeLabel` / `regular` / `dropIn` | "Entra como" / "Mensalista" / "Avulso" |
| `invite.regularHelp` / `dropInHelp` | "Mensalista tem prioridade na lista de cada rodada." / "Avulso entra na lista quando abrem as vagas dos avulsos." |
| `invite.qrLabel(nome, tipo)` | "QR do convite do Racha de terça, para mensalista" |
| `invite.activeLinks(n)` | "Links valendo (2)" |
| `invite.linkRow(tipo, dia, usos)` | "Mensalista · criado em 12 nov · 3 entradas" |
| `invite.roundHint` | "Só para uma rodada? Mande o link da rodada, na tela da rodada." |
| `rounds.create.publish` | "Publicar e mandar link da rodada" |
| `rounds.detail.shareOnWhatsApp` | "Mandar link da rodada" |
| `rounds.detail.shareHelp` | "Quem tocar VOU entra na lista desta rodada e no grupo, como avulso." |
| `rounds.guest.blockTitle` / `open` / `title` | "Jogador sem conta" / "Adicionar jogador sem conta" / "Adicionar jogador sem conta" |
| `groups.home.noRoundsBody` | "Quando uma rodada for marcada, ela aparece aqui." |
| API `WebTexts.InviteBrandTag` / `RoundBrandTag` | "Convite do grupo" / "Lista da rodada" |
| web `invite.joinsAs(tipo)` | "14 membros · você entra como mensalista" / "... como avulso" |

## Criteria

### S1: tocar no grupo mostra Membros e Como jogamos (P1)

Quem toca no cartão chega aos membros e às regras do grupo sem procurar.

**Acceptance Criteria**

1. WHEN um membro toca no cartão do grupo na aba Grupos THEN o app SHALL abrir a tela do grupo com o nome do grupo como título, a linha "Você é {papel}" e, antes das rodadas, os atalhos "Membros" (com "{N} no grupo", `N` = `activeMembers` de `GET /v1/groups/{groupId}`) e "Como jogamos" (com "Regras, dia, horário e local")
   - grupo com 1 membro → "1 no grupo"; 14 → "14 no grupo"
2. WHEN o membro toca "Membros" THEN o app SHALL abrir a tela 19 desse grupo; WHEN toca "Como jogamos" THEN SHALL abrir a tela 18 (só leitura para Placar e Jogador, como hoje)
3. WHERE quem abre é Admin ou Co-admin the app SHALL mostrar também o botão "Convidar para o grupo", que abre a 19d; Placar e Jogador SHALL não ver o botão
4. WHILE o grupo ainda não carregou, o atalho "Membros" SHALL aparecer sem o número (nunca "0 no grupo"); IF a leitura do grupo falha THEN os atalhos SHALL continuar tocáveis e a lista de rodadas SHALL mostrar o próprio erro, como hoje
5. WHEN a tela 19 abre THEN o app SHALL buscar os membros de novo (mesmo com o cache de 60 s ainda novo), para quem acabou de aceitar o convite aparecer
6. The app SHALL manter os links do rodapé do cartão (17) como estão: "Membros", "Como jogamos" e "Editar rodada" ou "Criar rodada" para quem organiza (`design/mvp/Grupos.dc.html`)
7. The app SHALL mostrar fora das telas da rodada (06, 26, 21, sorteio e resumo) só contagens da rodada ("14/14 · 2 na espera", "12/12 confirmados", "Vou · 11/18"), nunca nomes de quem vai: Início (03), cartão do grupo (17) e linhas da tela do grupo já cumprem; o teste fixa que `RoundCardModel` e `GroupRoundItem` não têm campo de nome
8. Os atalhos SHALL ter alvo de toque ≥ 44 e rótulo de acessibilidade "Membros, 14 no grupo" e "Como jogamos, regras, dia, horário e local"

### S2: depois de criar o grupo, o primeiro passo é convidar (P1)

Quem acabou de criar o grupo vê primeiro como chamar a galera, e a rodada vem em segundo.

**Acceptance Criteria**

9. WHEN o admin toca "Criar grupo" na tela 05 e a API responde 201 THEN o app SHALL abrir a tela do grupo recém-criado, e não "Nova rodada", sem as telas 04, 04a e 05 na pilha: "Voltar" SHALL levar à tela de onde o assistente foi aberto (Início ou aba Grupos), nunca a um segundo grupo
10. WHILE o grupo tem `activeMembers` = 1 e nenhuma rodada (de qualquer estado, cancelada inclusive), the tela do grupo SHALL mostrar a Admin e Co-admin, acima dos atalhos, o cartão "Grupo criado. Agora:" com "1. Chamar a galera para o grupo" e o botão "Convidar para o grupo" (abre a 19d) e "2. Marcar a primeira rodada" e o botão "Nova rodada" (abre "Nova rodada" com o padrão do grupo, como faz hoje o fim do assistente)
    - 1 membro e 0 rodadas → cartão; 2 membros e 0 rodadas → sem cartão; 1 membro e 1 rodada cancelada → sem cartão; grupo ou rodadas ainda carregando, ou leitura com erro → sem cartão (nunca aparece e some em seguida)
11. WHILE o cartão "Grupo criado" aparece, the tela do grupo SHALL não repetir o botão "Convidar para o grupo" do critério 3 (um botão só com esse nome na tela)
12. The cartão SHALL sair só de `activeMembers` e da lista de rodadas que o app já busca (`groupFirstSteps`, puro), sem flag guardada no aparelho nem no estado do app (`docs/padroes/frontend.md`, registro único): quando o primeiro convidado entra ou a primeira rodada é criada, a próxima vez que a tela mostra os dados novos o cartão não aparece
13. The cartão SHALL não aparecer para Placar e Jogador (eles não chegam a um grupo com 1 membro, mas o seletor recebe o papel e o teste fixa os 4)

### S3: a lista de membros mostra todo mundo, separado por tipo

Quem abre Membros vê todas as pessoas numa lista só e sabe o tipo de cada uma.

**Acceptance Criteria**

14. WHEN um membro abre a tela 19 THEN o app SHALL mostrar uma lista só, sem abas, em seções nesta ordem: "Mensalistas (N)", "Avulsos (N)" (membros com conta e `memberType: dropIn`) e "Jogadores sem conta (N)" (`hasAccount: false`); dentro de cada seção, a ordem de hoje (você, Admin, Co-admin, Placar, Jogador, quem entrou antes)
    - 9 mensalistas, 4 avulsos, 1 sem conta → três seções, 9 + 4 + 1 = "14 no grupo"; nenhum sem conta → a seção "Jogadores sem conta" não aparece; nenhum avulso → "Avulsos" não aparece
15. IF não há nenhum mensalista THEN a seção "Mensalistas (0)" SHALL aparecer com "Ninguém é mensalista ainda. Toque na pessoa para mudar." só para Admin e Co-admin; para os outros, a seção não aparece
16. WHEN alguém aceita um convite de avulso e o admin abre a 19 THEN a pessoa SHALL aparecer em "Avulsos" sem trocar de aba nem rolar para outra tela
17. WHERE quem abre é Admin ou Co-admin the 19 SHALL ter no rodapé um botão só, "Convidar para o grupo", que abre a 19d; para Placar e Jogador, nenhum rodapé
18. WHEN quem vê o ⋯ de uma linha toca em qualquer lugar dessa linha THEN o app SHALL abrir a mesma folha 19c que o ⋯ abre; uma linha sem ⋯ SHALL não ser tocável; a linha tocável SHALL ter alvo ≥ 44 e rótulo "Opções de {apelido}"
19. WHEN o Admin muda o tipo na folha 19c (Mensalista ↔ Avulso) e a resposta chega THEN a pessoa SHALL mudar de seção, as contagens das duas seções SHALL mudar juntas e a 19 SHALL mostrar "{apelido} agora é mensalista." (ou "avulso."), anunciado pelo leitor de tela, até a próxima troca ou até sair da tela; IF a troca falha THEN a 19c SHALL mostrar o erro de hoje e nenhuma frase de sucesso
20. The 19 SHALL continuar com o aviso de notas, a linha de privacidade, a nota de cada linha, a folha 19c, sair, remover e denunciar como hoje (ADR 0049, D6 e D9)

### S4: os ajustes do grupo ficam na tela do grupo

Nome e saída do grupo ficam num lugar só, com um nome que quem procura "ajustes" encontra.

**Acceptance Criteria**

21. WHEN um membro rola a tela do grupo até o fim THEN o app SHALL mostrar a seção "Ajustes do grupo", depois das rodadas, com "Nome do grupo" e o nome atual (só para Admin e Co-admin, que têm `RenameGroup`) e "Sair do grupo" (todos os papéis)
22. WHEN o Admin ou o Co-admin toca "Nome do grupo" THEN o app SHALL abrir uma folha com o campo "Nome" já preenchido, "Salvar" e "Cancelar"; WHEN toca "Salvar" THEN SHALL enviar `PATCH /v1/groups/{groupId} { name }` e, com o 200, fechar a folha e mostrar o nome novo no título da tela do grupo, no cartão da aba Grupos (17) e no cabeçalho da 19, sem recarregar à mão
    - nome igual ao de hoje ou só espaços → "Salvar" desativado; 60 letras → 200; 61 letras → o texto de `groups.name-invalid` ("Escolha um nome de até 60 letras, sem deixar em branco.") e a folha aberta com o que foi digitado
23. IF o `PATCH` falha (sem conexão, 403, 404) THEN a folha SHALL mostrar o texto do código, manter o texto digitado e deixar "Salvar" tocável de novo; "Cancelar" SHALL fechar sem mudar nada
24. The estado da folha (aberta, texto digitado, salvando, erro) SHALL ficar num reducer próprio, com teste exaustivo das transições; o nome mostrado fora da folha SHALL vir só do cache do servidor (registro único)
25. WHEN um membro toca "Sair do grupo" THEN o app SHALL abrir a mesma confirmação que a 19c abre para a própria linha e, confirmando, usar a mesma `leaveGroupMutation`; o último admin SHALL receber o mesmo erro de hoje; depois de sair, o app SHALL voltar à aba Grupos sem o grupo
26. The 19c SHALL continuar com "Sair do grupo" na própria linha, como hoje; a tela 18 SHALL não mudar nesta fatia

### S5: o admin responde Vou na própria rodada

Quem organiza confirma a própria presença como qualquer jogador, sem se adicionar pela folha.

**Acceptance Criteria**

27. WHERE a rodada tem a presença ligada (`attendance.enabled`), WHILE ela não está cancelada nem encerrada, the 06 SHALL mostrar a Admin e Co-admin o cartão "Sua presença" da 26 (`design/mvp/RodadaJogador.dc.html`), acima de "Ver a lista de N/M confirmados", com os mesmos estados, textos e botões que `playerPresence` dá ao jogador ("VOU", "NÃO VOU", sair da lista com a confirmação "Sair da lista?")
28. WHEN o Admin toca "VOU" no cartão THEN o app SHALL enviar `PUT /rounds/{roundId}/attendance/me` e, com a resposta, mostrar o novo estado do cartão, a contagem "N/M confirmados" e a lista com o admin, na posição e com o tipo que a API der
    - admin mensalista em rodada com vaga → confirmado; rodada lotada com espera ligada → "1 na espera"; admin avulso antes de abrir a janela dos avulsos → o mesmo texto que a 26 mostra ao avulso, sem "VOU" (a folha 21 continua podendo pô-lo na lista, porque `attendance/{memberId}` ignora a janela, `rodadas.md:105`)
29. The rodapé da 06 SHALL continuar só com "Abrir quadra" e "Sortear times" (ou "Montar times"); os botões da presença ficam dentro do cartão, no corpo da tela
30. IF a presença está desligada, a rodada está cancelada ou já terminou THEN o cartão SHALL não aparecer
31. The confirmação de sair e o envio SHALL usar o reducer e o `model.respond` que a 26 já usa (`RoundScreenModel`), sem estado novo de presença no app; o cartão do admin e o da 26 SHALL sair do mesmo componente (variantes explícitas, sem prop booleana de modo)

### S6: um nome para cada coisa no app

Quem lê um botão sabe se ele mexe no grupo ou na rodada.

**Acceptance Criteria**

32. WHERE quem abre a 06 tem o `shareUrl` the botão do link SHALL se chamar "Mandar link da rodada" (acessibilidade: "Mandar o link da rodada no WhatsApp") e ter embaixo "Quem tocar VOU entra na lista desta rodada e no grupo, como avulso."
33. WHEN o admin abre "Nova rodada" THEN o botão principal SHALL se chamar "Publicar e mandar link da rodada" (acessibilidade: "Publicar a rodada e mandar o link no WhatsApp"); o que ele faz não muda
34. The 19d SHALL ter o título "Convidar para o grupo", o botão "Mandar convite no WhatsApp" e, na Parte 1, a frase "Quem abrir o link ou ler o QR entra no grupo como avulso. Você muda para mensalista em Membros." (a Parte 2 a troca pelo critério 53)
35. The textos das telas 21 e 21b e da 19 SHALL dizer "jogador sem conta" onde hoje dizem "convidado": "Jogador sem conta" (título do bloco), "Adicionar jogador sem conta" (botão e título da 21b), "Escreva o nome ou apelido do jogador sem conta." e os erros `groups.guest-invalid`, `groups.guest-name-invalid` e `groups.role-needs-account` com a mesma troca
36. The textos do app SHALL usar "convite", "convidar" e "convidado" só para o convite do grupo: um teste percorre os arquivos de `apps/mobile/src/strings/` e reprova qualquer texto com `convid` ou `convit` (sem diferenciar maiúsculas) fora de uma lista fechada de chaves do convite do grupo (19d, tela do grupo, 19, erros `groups.invite-*`)
    - "Adicionar convidado" → reprova; "Convidar para o grupo" em `members.inviteToGroup` → passa
37. The 19d e a tela do grupo SHALL não mostrar o link da rodada, e a 06 SHALL não mostrar o convite do grupo
38. WHEN alguém sem rodada nos próximos dias abre o Início THEN o texto SHALL ser "Nenhuma rodada marcada." e "Quando uma rodada for marcada, ela aparece aqui." (o mesmo para admin e jogador; "Ver seus grupos" continua)

### S7: o admin escolhe o tipo ao convidar

Quem entra pelo convite vira mensalista ou avulso conforme o admin escolheu.

**Acceptance Criteria**

39. WHEN o Admin ou o Co-admin envia `POST /v1/groups/{groupId}/invites` com `{ "memberType": "regular" }` THEN a API SHALL responder 201 com `memberType: "regular"` e gravar `member_type = 'regular'`
    - sem corpo → 201 `dropIn`; `{}` → 201 `dropIn`; `{ "memberType": "dropIn" }` → 201 `dropIn`
40. IF `memberType` é `null`, número, texto desconhecido (`"guest"`, `"Regular"`) ou vem com campo a mais THEN a API SHALL responder 400, sem criar convite
41. IF quem cria um convite `regular` não tem `ChangeMemberType` THEN o agregado SHALL recusar com 403 `groups.forbidden` (hoje inalcançável pela tabela de papéis; o teste confere que a regra está em `CreateInvite` lendo `RolePermissions` para os 4 papéis)
42. WHEN uma pessoa nova aceita um convite `regular` THEN a API SHALL responder 201 e o membro SHALL ser `player` e `regular`; com um convite `dropIn`, `player` e `dropIn`
43. WHEN quem saiu do grupo aceita um convite THEN SHALL voltar com o mesmo `MemberId`, `player` e o tipo **do convite** (pergunta 270), e `joined_at` da volta
    - saiu admin mensalista, volta por convite avulso → `player`, `dropIn`; saiu jogador avulso, volta por convite mensalista → `player`, `regular`
44. WHEN um membro ativo aceita um convite de qualquer tipo THEN a API SHALL responder 200 com o mesmo `MemberId`, sem mudar papel nem tipo e sem contar uso (pergunta 269)
    - mensalista aceita convite avulso → continua `regular`; avulso aceita convite mensalista → continua `dropIn`
45. IF quem foi removido aceita um convite `regular` THEN a API SHALL responder 403 `groups.member-removed`, como hoje
46. WHEN uma pessoa entra pelo link da rodada (`POST /v1/round-links/attendance`) THEN SHALL entrar `player` e `dropIn`, como hoje (ADR 0070, D2); membro ativo fica como está
47. The migração SHALL deixar todo convite que já existe com `member_type = 'drop_in'`, e esses links SHALL continuar valendo e pondo a pessoa como avulso
48. WHERE o grupo tem mensalistas ligado (`regulars.enabled`) WHEN o admin abre a 19d THEN o app SHALL mostrar "Entra como" com "Mensalista" e "Avulso" (rádio, um escolhido), começando em "Mensalista" (pergunta 267), e o QR e o link do tipo escolhido; WHERE mensalistas está desligado the 19d SHALL não mostrar a escolha e SHALL usar o link avulso
49. WHEN o admin troca o tipo THEN o app SHALL mostrar o link desse tipo: o guardado no aparelho se o servidor ainda o lista com o mesmo `inviteId` e o mesmo `memberType`; senão, cria outro desse tipo. Voltar ao primeiro tipo SHALL mostrar o mesmo link de antes, sem criar outro
    - abrir, trocar para Avulso, voltar para Mensalista → 2 `POST` no total, nunca 3
50. WHEN o admin toca "Desativar este link e gerar outro" THEN o app SHALL revogar só o link do tipo mostrado; o do outro tipo SHALL continuar valendo e guardado
51. The app SHALL guardar o link avulso na chave de hoje (`sacou.invite.<groupId>`) e o mensalista em `sacou.invite.<groupId>.regular`; o link que um aparelho já guardava SHALL aparecer como o link de avulso, sem gerar outro; sair da conta SHALL apagar os dois
52. The token SHALL continuar só no `InviteLinkStore` e no resultado da mutação (ADR 0049, D7): nunca no reducer (que guarda só o tipo escolhido, `confirmingRegenerate` e `copied`), no cache, na rota ou em log; IF o `POST` falha com 409 `groups.invite-limit` THEN a 19d SHALL mostrar o texto do código e "Tentar de novo", como hoje, e o outro tipo SHALL continuar trocável

### S8: o tipo e os nomes ficam visíveis nas páginas e na 19d

Admin e convidado veem o tipo; cada página diz se é do grupo ou da rodada.

**Acceptance Criteria**

53. The 19d SHALL mostrar "Quem entrar por este link fica no grupo e vê todas as rodadas.", a frase de ajuda do tipo escolhido e, no fim, "Só para uma rodada? Mande o link da rodada, na tela da rodada."
54. WHERE quem abre a 19d é Admin ou Co-admin the 19d SHALL mostrar no fim "Links valendo (N)", um por convite válido, do mais novo ao mais antigo, com "Mensalista · criado em 12 nov · 3 entradas" ou "Avulso · ..." e "Revogar" (com a confirmação de hoje); revogar o link mostrado acima SHALL trocar o QR por um novo do mesmo tipo
55. WHEN a pessoa abre o `/c#token` logada THEN a página SHALL mostrar "{N} membros · você entra como mensalista" (ou "como avulso"); `alreadyMember: true` SHALL continuar mostrando "Você já está nesse grupo. Abra o app para ver as rodadas.", sem o tipo
56. WHEN alguém abre a página `/c` THEN o rótulo ao lado de "Sacou" SHALL ser "Convite do grupo"; WHEN abre a página `/r` THEN SHALL ser "Lista da rodada", nunca "Convite do grupo" (o teste da página `/r` confere o HTML com o link válido, com o link inválido e com a rodada cancelada)
57. `docs/dominio/grupos.md` SHALL dizer, nas linhas 17, 18 e 21 e na tabela de rotas, que quem entra pelo convite recebe o tipo do convite; o ADR 0090 SHALL registrar as doors 1 a 4 e o destino depois de criar o grupo; `docs/seguranca/modelo-de-ameacas.md` SHALL ganhar o risco do link de mensalista vazado; `docs/dominio/glossario.md` SHALL ganhar a seção "Palavras da interface" com a tabela do glossário deste plano (a S6 a escreve, a S8 acrescenta os rótulos das páginas)

### S9: excluir e denunciar o grupo ficam em Ajustes do grupo

Depois do merge da E6.10, o que é do grupo sai das regras do jogo.

**Acceptance Criteria**

58. WHERE quem abre a tela do grupo é Admin the seção "Ajustes do grupo" SHALL mostrar "Excluir grupo" (variante `dangerOutline`) com o texto de ajuda da E6.10, e tocar SHALL abrir o mesmo diálogo da E6.10 (nome digitado), com o mesmo resultado
59. WHEN qualquer membro abre a seção THEN SHALL ver "Denunciar grupo", que abre o mesmo fluxo da E6.6
60. The tela 18 SHALL deixar de mostrar "Excluir grupo" e "Denunciar grupo" (pergunta 276) e terminar no bloco "MVP do dia", como `design/mvp/AjustesGrupo.dc.html`

## Percurso no emulador

Percurso de 29/11/2026 como admin novo (`percurso.md`, capturas em `capturas/`). Onde cada tropeço fica:

| Tropeço | Gravidade | Onde o plano resolve |
| --- | --- | --- |
| T1. Criar o grupo cai em "Nova rodada" | alta | **S2**, critérios 9 a 13 (pergunta 272): a tela do grupo abre com "1. Chamar a galera para o grupo" antes de "2. Marcar a primeira rodada". Captura `01-criar-grupo-cai-em-nova-rodada.png` |
| T2. Convidar só existe no rodapé de Membros | alta | **S1**, critério 3 (botão na tela do grupo); **S2**, critério 10 (cartão logo depois de criar); **S3**, critério 17 (rodapé da 19). A aba "Convites" vazia e sem ação some com a S3 (pergunta 266). O botão no cartão da aba Grupos (17) fica de fora: o cartão é desenhado e os três caminhos acima bastam |
| T3. Quem entra pelo convite vira avulso; texto fala de "papel" | alta | **S7**, critérios 42 a 52 (resposta 264, perguntas 267, 269, 270); o texto "Você muda o papel" já sai na **S6**, critério 34, e a Parte 2 o troca pelo critério 53 |
| T4. Membros abre numa aba vazia | média | **S3**, critérios 14 a 16 (lista única, pergunta 266) e **S1**, critério 5 (relê ao abrir) |
| T5. `/r` se chama "Convite do grupo" | alta | **S8**, critério 56 (`WebTexts.BrandTag` vira dois rótulos). Mostrar o nome do grupo no `/c` antes do login fica de fora (Out of scope, ADR 0070, D8) |
| T6. Dois "Mandar no WhatsApp" | média | **S6**, critérios 32 a 34 (pergunta 274): "Mandar link da rodada", "Publicar e mandar link da rodada", "Mandar convite no WhatsApp". Ícones diferentes ficam a cargo do desenvolvedor, dentro do tema |
| T7. O admin não tem "Vou" | média | **S5**, critérios 27 a 31 (pergunta 273) |
| T8. Três sentidos de "convite" | média | **S6**, critérios 35 e 36, e o "Glossário da interface" (pergunta 274); **S8**, critério 56 nas páginas |
| T9. Não há ajustes do grupo | média | **S4**, critérios 21 a 26 (nome e sair, pergunta 275); **S9**, critérios 58 a 60 (excluir e denunciar, pergunta 276); **S1**, critério 1 ("Como jogamos" com "Regras, dia, horário e local", onde já estão dia, horário e local) |
| T10. Início fala do organizador para o organizador | baixa | **S6**, critério 38 (texto neutro). O botão "Marcar rodada" no Início fica de fora: o Início junta vários grupos, e escolher o grupo ali é tela nova |
| T11. Ações só no ⋯; troca sem aviso | baixa | **S3**, critérios 18 e 19 |
| T12. Pedidos fora de hora (dispositivos próximos, notificação de jogador para o admin, perfil de quadra que volta) | baixa | Fora: são da permissão nativa, das notificações e do perfil, outra área. Viram pendência para o orquestrador (Out of scope) |
| T13. A lista da rodada no app não mostra o tipo | baixa | Fora: as telas 06 e 26 desenham a lista numerada pela vaga; agrupar por tipo é mudança do design da rodada (Out of scope, `docs/ideias.md`) |

Ressalvas do ambiente do percurso (convite escondido sem `EXPO_PUBLIC_INVITE_BASE_URL`, `/r` sem `RoundPage__PublicBaseUrl`, API sem `ASPNETCORE_ENVIRONMENT` e `ConnectionStrings__Sacou`, aceite pela web sem Firebase em `localhost`) foram para `docs/operacao/teste-no-emulador.md`. Por causa do aceite simulado, o percurso não avaliou a `/c` depois do login: a conferência da S8 é no ambiente de teste.

## Out of scope

| Excluded | Why |
| --- | --- |
| Aceitar o convite dentro do app (link universal) | O aceite é a página `/c` desde a E4.16; é capacidade nova |
| Escolher o papel no convite (Placar, Co-admin) | O pedido é só o tipo; dar poder por link é outra decisão de segurança |
| Aviso "Fulano entrou no grupo" | Capacidade nova (notificação); vai para `docs/ideias.md` |
| Mudar o tipo de quem entra pelo link da rodada | Resposta 264: segue avulso |
| Converter de uma vez os avulsos que já entraram | Pergunta 271: o admin marca na 19c |
| Busca e filtro na 19 | Com até 300 membros e três seções, não é preciso no piloto |
| Nome do grupo na página `/c` antes do login (T5) | ADR 0070, D8: o servidor não mostra dado do grupo a quem só tem o link; mudar isso expõe o nome nas prévias do WhatsApp |
| Botão "Convidar" no cartão da aba Grupos (T2) | O cartão da 17 é desenhado; a tela do grupo, o cartão "Grupo criado" e a 19 já levam ao convite |
| "Marcar rodada" no Início (T10) | O Início junta vários grupos; escolher o grupo ali é tela nova |
| Lista da rodada agrupada por tipo no app (T13) | As telas 06 e 26 desenham a lista pela vaga; vai para `docs/ideias.md` |
| Permissão de dispositivos próximos na abertura, texto da notificação para o admin, "Pular" do perfil de quadra (T12) | Outras áreas (permissão nativa, notificações, perfil); pendência para o orquestrador abrir tarefa |
| Mudar as telas 06, 26 e 21 além do cartão de presença do admin, do botão do link e da palavra "convidado" | Elas já listam a rodada só dentro da rodada |
| Renomear `guest` e os outros nomes do código | O glossário muda só a interface; o código segue o glossário de domínio |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Corpo do `POST` de convite | Opcional; ausente = `dropIn` | Compatível com o app instalado no teste interno da Play (door 2) | n |
| Título da tela do grupo | Nome do grupo no lugar de "Rodadas do grupo"; rodadas viram a seção principal | Quem nunca abriu o app procura o grupo pelo nome | n |
| Jogador sem conta | Seção própria, depois dos avulsos; o tipo dele segue avulso | `grupos.md:10`; o selo "Sem conta" já existe | n |
| Frase do tipo | Genérica ("prioridade na lista", "quando abrem as vagas dos avulsos"), igual mesmo com a presença desligada | Um texto que lê a configuração seria regra a mais para um rótulo | n |
| Contagens fora da rodada | Ficam (Início, cartão, tela do grupo) | O design as desenha; o pedido fala de listar membros, não de contar | n |
| Mensagem do WhatsApp do convite | Igual à de hoje, sem o tipo | O tipo aparece na prévia do `/c` | n |
| Quando o cartão "Grupo criado" some | Com 2 membros ou qualquer rodada, sem botão "Agora não" | Ele já está na tela do grupo, abaixo do título; sem flag, nada a guardar nem a apagar | n |
| Frase da 19d na Parte 1 | "entra no grupo como avulso. Você muda para mensalista em Membros." | É o que a API faz até a Parte 2; tira já a palavra "papel" (T3) | n |
| Início sem rodada | Um texto só para todos os papéis | O Início junta grupos com papéis diferentes | n |
| Aviso da troca de tipo | Frase na 19 até a próxima troca ou sair da tela, guardando só o `MemberId` e o tipo novo no reducer da 19 | O apelido vem da lista na hora de mostrar (registro único) | n |

**Open questions:**

- **265 · Quem vê os atalhos da tela do grupo** (`blocks` S1). Opções: (1) todos os membros veem "Membros" e "Como jogamos"; "Convidar" só Admin e Co-admin; (2) só quem organiza vê os atalhos. **Recomendação: 1.** As duas telas já são `ViewGroup` (o jogador vê sem notas, sem convites e com a 18 só leitura), e hoje o jogador não tem caminho nenhum até os membros.
- **266 · Tela 19 sem abas** (`blocks` S3; foge de `Membros.dc.html`). Opções: (1) lista única com as seções Mensalistas, Avulsos e Jogadores sem conta; a aba "Convites" vai para o fim da 19d como "Links valendo"; o rodapé vira um botão só, "Convidar para o grupo" (o QR fica na 19d); (2) manter as abas do design e só abrir na aba de quem entrou por último; (3) abas "Todos", "Mensalistas", "Avulsos" e "Convites". **Recomendação: 1.** É a que exige menos toques e não esconde ninguém; o percurso confirmou o tropeço da aba vazia (T4). Na Parte 1A, "Links valendo" ainda não existe: revogar um link que não é o mostrado fica sem tela até a Parte 2 (o "Desativar este link" continua). Vira AD-008 quando aprovada.
- **267 · Tipo já escolhido ao abrir a 19d** (`blocks` S7). Opções: (1) Mensalista quando o grupo tem mensalistas ligado; sem mensalistas, nenhuma escolha e o link é avulso; (2) Mensalista sempre, com a escolha sempre visível; (3) Avulso, como hoje; (4) nenhum, e o QR só aparece depois de escolher. **Recomendação: 1.** O convite do grupo é para quem vai ficar; quem vem para uma rodada usa o link da rodada. Num grupo sem mensalistas (modelo "Racha aberto"), a escolha só confundiria. O tipo fica escrito acima do QR.
- **268 · Prévia do `/c` mostra o tipo** (`blocks` S8). Opções: (1) "14 membros · você entra como mensalista"; (2) não mostrar. **Recomendação: 1.** Quem entra sabe o que combinou com o admin; o dado só vai a quem tem o token.
- **269 · Membro ativo que abre um convite de outro tipo** (`blocks` S7). Opções: (1) não muda nada; (2) só promove avulso a mensalista, nunca rebaixa. **Recomendação: 1.** O tipo é decisão do admin na 19c; com a 2, um link de mensalista vazado promove qualquer avulso do grupo sem o admin ver.
- **270 · Quem saiu e volta pelo convite** (`blocks` S7). Opções: (1) volta com o tipo do convite, sempre Jogador; (2) volta sempre avulso, como hoje. **Recomendação: 1.** Igual a uma pessoa nova: o admin que manda um link de mensalista espera mensalista.
- **271 · Avulsos que já entraram pelo convite antigo** (`open`). Opções: (1) nada automático: o admin marca cada um na 19c (agora tocando na linha, na seção "Avulsos"); (2) um comando que torna mensalista todo avulso que entrou por convite. **Recomendação: 1.** São poucas pessoas no piloto, e o banco não guarda por qual convite cada um entrou.
- **272 · Para onde vai o admin depois de "Criar grupo"** (`blocks` S2; muda a resposta da pergunta 48, E4.6). Opções: (1) tela do grupo com o cartão "Grupo criado. Agora:" (1. Convidar para o grupo, 2. Nova rodada), que some com o segundo membro ou a primeira rodada; (2) direto para a 19d, com "Marcar a primeira rodada" no fim; (3) manter "Nova rodada", como hoje. **Recomendação: 1.** Põe o convite do grupo antes do link da rodada (T1), não esconde a rodada e não cria tela nem estado guardado. A 2 tira o admin do grupo logo no primeiro minuto.
- **273 · "Vou" do admin na própria rodada** (`blocks` S5; a 06 de `Rodada.dc.html` não desenha presença). Opções: (1) o cartão "Sua presença" da 26 na 06 de Admin e Co-admin, acima de "Ver a lista", com as mesmas regras do jogador (inclusive a janela dos avulsos); "Adicionar quem confirmou no WhatsApp" continua; (2) só destacar "Você" no topo da folha 21; (3) como hoje. **Recomendação: 1.** É o mesmo gesto do jogador, que o admin já conhece, e não mexe no rodapé de sortear e abrir a quadra.
- **274 · Um nome para cada coisa** (`blocks` S6 e S8; renomeia textos que `AdicionarJogador.dc.html`, `AdicionarConvidado.dc.html` e `Convidar.dc.html` desenham). Opções: (1) o glossário deste plano inteiro: "Jogador sem conta" e "Adicionar jogador sem conta" no lugar de "convidado"; "Mandar convite no WhatsApp" (grupo); "Mandar link da rodada" e "Publicar e mandar link da rodada" (rodada); rótulos "Convite do grupo" no `/c` e "Lista da rodada" no `/r`; (2) só os botões e os rótulos das páginas, mantendo "convidado"; (3) só o rótulo do `/r`. **Recomendação: 1.** "Convidado sem conta" e "convite do grupo" lado a lado foram o tropeço T8; com a 2, a palavra "convite" continua com dois sentidos. Vira AD-010 quando aprovada.
- **275 · Ajustes do grupo** (`blocks` S4). Opções: (1) seção "Ajustes do grupo" no fim da tela do grupo, com "Nome do grupo" (Admin e Co-admin) e "Sair do grupo" (todos); "Como jogamos" fica no atalho do topo com "Regras, dia, horário e local"; (2) tela nova "Ajustes do grupo" com nome, Como jogamos, sair e excluir; (3) só o atalho "Como jogamos", sem mudar o nome pelo app. **Recomendação: 1.** Sem tela nova e com um toque a menos que a 2; o nome hoje não se muda em lugar nenhum do app, embora a rota exista.
- **276 · Excluir e denunciar o grupo depois da E6.10** (`blocks` S9; mexe no que a E6.10 e a E6.6 puseram no fim da 18). Opções: (1) os dois saem da 18 e vão para "Ajustes do grupo", com o mesmo diálogo e o mesmo fluxo; (2) ficam no fim da 18; (3) excluir vai para "Ajustes do grupo" e denunciar fica na 18. **Recomendação: 1.** A 18 volta a ser só regras, como o design desenha, e o que é do grupo fica junto. Só depois do merge da E6.10, para não conflitar com ela.

## Differences from the source

| Source shows | Product shows | Confirmed |
| --- | --- | --- |
| 19: abas "Mensalistas (9)", "Avulsos (5)", "Convites" | Lista única com seções e "Jogadores sem conta"; convites em "Links valendo" na 19d | n - pergunta 266, vira AD-008 |
| 19: rodapé "Convidar por link" e "QR do grupo" | Um botão "Convidar para o grupo" | n - pergunta 266, AD-008 |
| 19: "14 na lista" | "14 no grupo" ("lista" é a palavra da rodada) | n - pergunta 266, AD-008 |
| 19: só o ⋯ abre as opções | A linha toda abre a 19c, e uma frase confirma a troca de tipo | n - pergunta 266, AD-008 |
| 19d: título "Convidar", texto "entra no grupo como jogador. Você muda o papel depois, em Membros.", botão "Mandar no WhatsApp" | "Convidar para o grupo", "Entra como" com Mensalista e Avulso, "Mandar convite no WhatsApp", "Links valendo" e a linha do link da rodada | n - perguntas 267 e 274, viram AD-009 e AD-010 |
| 19d: `sacou.app/c/K7fQ2x…` | `sacou.app/c#K7fQ2x…` (já é assim desde a E4.16) | y - ADR 0049, D7 |
| 06: sem presença do admin | Cartão "Sua presença" da 26, acima de "Ver a lista" | n - pergunta 273, vira AD-011 |
| 21 e 21b: "Convidado sem conta", "Adicionar convidado" | "Jogador sem conta", "Adicionar jogador sem conta" | n - pergunta 274, AD-010 |
| 18: termina em "MVP do dia" (a E6.10 e a E6.6 põem "Excluir grupo" e "Denunciar grupo" no fim) | De novo termina em "MVP do dia"; os dois vão para "Ajustes do grupo" | n - pergunta 276, vira AD-012 |

## Sources

- `request.md` - binding - o pedido, a resposta 264 e a orientação "analise como se fosse um usuario sem entendimento do app"
- `percurso.md` - binding - os tropeços T1 a T13
- ![criar grupo cai em nova rodada](capturas/01-criar-grupo-cai-em-nova-rodada.png) - binding - T1, o que a S2 troca
- ![membros abre vazio](capturas/07-membros-2-membros-ninguem-aqui.png) - binding - T4, o que a S3 troca
- ![página /r com o rótulo do convite](capturas/11-pagina-r-rotulo-convite-do-grupo.png) - binding - T5, o que a S8 troca
- ![rodada do admin sem Vou](capturas/10-rodada-admin-sem-botao-vou.png) - binding - T7, o que a S5 troca
- `design/mvp/Grupos.dc.html` (17) - binding - o cartão e o rodapé, que não mudam
- `design/mvp/Membros.dc.html` (19), `MembroOpcoes.dc.html` (19c), `Convidar.dc.html` (19d) - binding - menos o que está em "Differences from the source"
- `design/mvp/RodadaJogador.dc.html` (26) - binding - o cartão "Sua presença" que a 06 do admin reusa
- `design/mvp/AjustesGrupo.dc.html` (18), `Rodada.dc.html` (06), `Inicio.dc.html` (03), `AdicionarJogador.dc.html` (21), `AdicionarConvidado.dc.html` (21b) - binding - conferidas: nenhuma lista nomes da rodada fora da rodada; a 06 não desenha o botão do link da rodada nem a presença do admin
- ADR 0040 (D9, D10), ADR 0049 (D6, D7), ADR 0070 (D2, D8), ADR 0075 (tela de rodadas do grupo); pergunta 48 (destino depois de criar o grupo)

## Test plan

- **xUnit, domínio (`Group`):** `CreateInvite` com os dois tipos e os 4 papéis; `Accept` de pessoa nova, de quem saiu (os 2 exemplos do critério 43), de ativo (os 2 exemplos do 44, sem uso contado), de removido com convite `regular`; `JoinAsDropIn` continua `DropIn`; `RevokeInvitesOfPowerless` revoga os dois tipos.
- **xUnit, contrato:** `POST` sem corpo, `{}`, `regular`, `dropIn`, `null`, `"Regular"`, `"guest"`, `5`, campo a mais; a lista e a prévia trazem `memberType`; teste de guarda das rotas continua verde.
- **xUnit, páginas:** `/r` com "Lista da rodada" e sem "Convite do grupo" (link válido, inválido, rodada cancelada); `/c` com "Convite do grupo".
- **Integração (Postgres real):** migração num banco com convites antigos → todos `drop_in` e o aceite põe avulso; o `CHECK` recusa `'mensal'`; o aceite concorrente de dois tipos pela mesma pessoa (um 201, outro 200, tipo do primeiro).
- **Vitest, app:**
  - `afterCreateGroupHref` aponta para a tela do grupo; a saída do assistente chama `dismissAll` antes do `push` (troca o teste de `round-detail.test.ts:268`).
  - `groupFirstSteps`: os 4 exemplos do critério 10 e os 4 papéis do 13; um botão "Convidar para o grupo" só por tela (critério 11).
  - Atalhos por papel (265) e o número ausente enquanto carrega.
  - `membersSections`: os 3 exemplos do critério 14, a seção vazia do 15 por papel, a ordem; a linha tocável só com ⋯; a frase da troca só depois da resposta, nunca com erro.
  - Reducer da folha de nome exaustivo; os exemplos do critério 22 (igual, espaços, 60 e 61 letras); o efeito de cache atualiza o grupo e a lista.
  - Presença do admin: o cartão aparece só com presença ligada e rodada aberta; o envio vai para `attendance/me`; avulso antes da janela sem "VOU".
  - Varredura dos textos do critério 36 com a lista fechada; os textos novos da tabela.
  - `openInviteLink` por tipo (o roteiro de 2 `POST` do critério 49, convite listado com o tipo errado → cria outro, chave antiga lida como avulso); `regenerate` só do tipo mostrado; `clearAll` apaga as duas chaves; reducer da 19d exaustivo e sem token; `inviteRows` com o tipo; a escolha some com mensalistas desligado.
- **Vitest, web:** reducer e view do `/c` com `memberType` dos dois tipos e com `alreadyMember`.
- **Sabotagens sugeridas ao testador:** `Accept` ignorando o tipo do convite; ativo mudando de tipo no aceite; `JoinAsDropIn` usando o tipo de um convite; a chave do mensalista igual à do avulso; sem conta contado em "Avulsos"; `refetchOnMount` tirado da 19; `afterCreateGroupHref` de volta para "Nova rodada"; o cartão "Grupo criado" com 2 membros; a presença do admin indo para `attendance/{memberId}` (ignoraria a janela); `/r` com o rótulo do convite.
- **Emulador (só o que muda; ambiente em `docs/operacao/teste-no-emulador.md`):** Parte 1A: criar grupo e cair na tela do grupo com o cartão; atalhos como Admin e como Jogador; 19 com as três seções e a troca de tipo pela linha. Parte 1B: mudar o nome e sair pela seção "Ajustes do grupo"; "VOU" do admin na 06; os botões renomeados da 06, de "Nova rodada" e da 21. Parte 2: 19d trocando o tipo, desativando um link e revogando em "Links valendo"; "Excluir grupo" em Ajustes. Páginas `/c` e `/r` no navegador; o aceite pela `/c` no ambiente de teste, porque o Firebase web não aceita `localhost`.

## Risks

- **Sensível (sim, Parte 2):** convite, QR e privilégio. Um link de mensalista vazado dá prioridade na lista a quem não devia; mitigação: o tipo aparece em "Links valendo", revogar é um toque, o membro aparece na seção "Mensalistas" e pode ser removido. Precisa do `revisor-seguranca` na Parte 2 e da linha nova no modelo de ameaças. A Parte 1 não é sensível: só usa rotas que existem (nome, sair, presença própria) com as permissões de hoje, e não toca token nem convite.
- **Conflito com a E6.10:** as duas migram o schema `groups` (snapshot do EF), a E6.10 põe filtro global nas leituras do Groups (a prévia do convite inclusive) e põe "Excluir grupo" na 18. Por isso a Parte 2 (migração, S9) vai **depois** do merge da E6.10. A Parte 1 divide com a E6.10 só `strings/groups.pt-BR.ts` e talvez a tela do grupo; conflito de texto, resolvido no rebase.
- **A pergunta 48 já foi respondida:** a S2 muda uma decisão do Gabriel; sem a resposta 272, a S2 não começa e a Parte 1A sai sem ela.
- **Presença do admin e a janela dos avulsos:** o `attendance/me` respeita a janela; um admin avulso pode estranhar não ter "VOU" antes de abrir. O texto da 26 explica, e a folha 21 continua como saída.
- **Varredura de "convite" nos textos:** a lista fechada de chaves pode crescer a cada tarefa nova; se ficar cara, vira regra de lint. Começa como teste.
- **Teto de 20 convites:** com dois tipos por aparelho, um grupo com vários admins chega mais perto do teto; o 409 já tem texto e "Links valendo" permite revogar.
- **Limite de requisições de criar convite:** trocar de tipo pode criar até 2 convites por visita; o roteiro do critério 49 impede o terceiro.
- **Leitura do app antigo:** o app antigo não manda tipo e cria avulso; não quebra.

## Partes e tamanho

- **Parte 1A = S1 + S2 + S3** (só app, sem door, cerca de 1.000 linhas com testes). Não é sensível. Pode rodar em paralelo com a E6.10: não toca a API, a migração nem a tela 18; o arquivo comum provável é `strings/groups.pt-BR.ts`. Se a 272 não estiver respondida, sai só S1 + S3 (cerca de 850).
- **Parte 1B = S4 + S5 + S6** (só app, sem door, cerca de 650 linhas com testes). Não é sensível. Depois da 1A (mesma área e mesma tela do grupo); também pode correr junto com a E6.10, respeitando o limite de 2 desenvolvedores no app.
- **Parte 2 = S7 + S8 + S9** (API, migração, app e web, cerca de 1.400 linhas escritas mais a migração gerada). Sensível: `revisor` e `revisor-seguranca` separados. Começa **depois do merge da E6.10** (migração do schema `groups` e o botão de excluir da 18). Desenvolvedor Opus, por ser sensível. Passa do corte de 800 linhas das tarefas de infraestrutura só se a migração contar; se o desenvolvedor passar de 250 mil tokens, a S9 sai num PR próprio.
- **Ordem com a E6.10:** a E6.10 vai primeiro na API (plano aprovado, branch ativa, migração própria). A 1A e a 1B não mexem na 18; a S9 move o botão da E6.10 só depois do merge dela.
