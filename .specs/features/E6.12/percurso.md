# E6.12 — Percurso do admin que nunca viu o app

Feito em 29/11/2026 no emulador Android (`Medium_Phone_API_37.0`), APK `development`, código igual ao da `main` (branch `task/E6.10-delete-group`). Dados do app limpos antes (`pm clear`), para começar como usuário novo. Contas criadas na hora com e-mail `@example.com`; nenhuma senha foi gravada no repositório.

Capturas reduzidas em `capturas/`. Os toques contam só os toques úteis (não contam digitação nem os toques gastos em becos sem saída, que estão listados à parte).

## Ressalvas do ambiente (não são defeitos do app)

1. **Botão de convite escondido no local.** O rodapé "Convidar por link" / "QR do grupo" da tela Membros só aparece com `EXPO_PUBLIC_INVITE_BASE_URL`, que o Metro local não tinha. Na primeira volta, passei ~14 toques sem achar o convite por isso. Reiniciei o Metro com a variável e o rodapé apareceu. A captura `03` é dessa primeira volta. O tropeço T2 vale mesmo com o rodapé, porque ele só existe dentro de Membros.
2. **Link da rodada sem `/r` no local.** Sem `RoundPage:PublicBaseUrl`, o "Publicar e compartilhar no WhatsApp" manda o texto sem link ("Confirma no app Sacou."), e o botão "Mandar no WhatsApp" some da rodada. Reiniciei a API com `https://localhost:5080` (ela recusa `http`) e abri a página por `http` à mão.
3. **Aceite do convite simulado.** A página `/c` local não criou a conta pela web ("Não deu certo agora. Tente de novo.", o Firebase web não aceita `localhost`), e o `google-services.json` não estava acessível para a REST do Firebase. A segunda conta (Joao) foi criada **pelo app**, e o aceite foi gravado direto no banco local do mesmo jeito que `Group.Accept` grava: `role = player`, `member_type = drop_in` (`GroupMember.cs`, linha 30) e `use_count + 1`. Por isso **não deu para avaliar a notificação "alguém entrou no grupo"** nem a tela da web depois do login.
4. O botão flutuante "Tools" do Expo (só no build de desenvolvimento) cobre a engrenagem "Configurações" da aba Eu; arrastei para o lado.
5. A API não sobe com `dotnet run` puro: precisa de `ASPNETCORE_ENVIRONMENT=Development` e `ConnectionStrings__Sacou` (está em `teste-no-celular.md`, mas não no resumo de `teste-no-emulador.md`).

## Roteiro feito

| Passo | Caminho (toques) | Toques | Becos sem saída |
|---|---|---|---|
| 0. Entrar | "Usar e-mail e senha" → aba "Criar conta" → e-mail → senha → "Criar conta" | 5 | Pedido do Android "Allow Sacou to find, connect to, and determine the relative position of nearby devices?" logo na abertura, sem explicação |
| 1. Criar grupo | Início "Criar grupo" → "Continuar com Racha organizado" → nome → "Criar grupo" | 4 | Nenhum. Mas o app **pula direto para "Nova rodada"** (T1) |
| 2. Convidar para o grupo | "Voltar" → aba "Grupo" → "Membros" → rodapé "Convidar por link" | 4 | Antes de achar: cartão do grupo (abre "Rodadas"), aba "Convites" ("Nenhum convite valendo.", sem ação), "Como jogamos" (só regras), aba "Eu", toque longo no cartão |
| 3. Ver o membro e marcar mensalista | aba "Grupo" → "Membros" → aba "Avulsos (2)" → "Opções de Joao" (ícone ⋮) → "Mensalista" → "Fechar" | 6 | Abriu na aba "Mensalistas (0)" com "Ninguém aqui ainda." e o topo "2 membros"; toque no nome do Joao não faz nada |
| 4. Criar rodada e mandar o link | aba "Grupo" → "Criar rodada" → "Publicar e compartilhar no WhatsApp" (abre o compartilhamento do Android) | 3 | Depois, para mandar de novo: rodada → "Mandar no WhatsApp" (2 toques a partir do Início) |
| 5. Ver quem vai | Início → cartão da rodada → "Ver a lista de 2/12 confirmados" | 2 | Para o admin entrar na própria rodada: "Adicionar quem confirmou no WhatsApp" → "Adicionar Você" (T7) |
| 6. Ajustes do grupo e voltar | aba "Grupo" → "Como jogamos" → "Voltar" → "Início" | 3 | Não existe tela de ajustes do grupo (nome, dia, local padrão, sair, excluir) (T9) |

## Tropeços

### T1 — Criar o grupo cai direto em "Nova rodada" · **alta**
- Tela: depois de "Criar grupo", abre "Nova rodada" / "Veio com o padrão do grupo. Mude só o que precisar." / "Publicar e compartilhar no WhatsApp".
- Captura: `capturas/01-criar-grupo-cai-em-nova-rodada.png`.
- O admin acabou de criar o grupo e quer chamar a galera. O app empurra para a rodada; o primeiro "compartilhar no WhatsApp" que ele vê é o **da rodada**, e daí nasce a mistura entre convite do grupo e da rodada.
- Sugestão: depois de criar, abrir uma tela "Grupo criado" com dois passos numerados: **1. Chamar a galera para o grupo** (link e QR do grupo) e **2. Marcar a primeira rodada** (opcional, "Agora não" leva à página do grupo).

### T2 — Convidar para o grupo só existe no rodapé de Membros · **alta**
- Tela: aba "Grupo" mostra o cartão com "Membros", "Como jogamos", "Criar rodada". Nada de "Convidar". O cartão abre "Rodadas". Em Membros, a aba "Convites" diz "Nenhum convite valendo." sem nenhum botão.
- Capturas: `capturas/04-aba-grupo-sem-convidar.png`, `capturas/03-membros-convites-sem-botao.png` (a 03 é do ambiente sem a variável; com ela, o rodapé "Convidar por link" aparece embaixo das abas).
- Sugestão: botão "Convidar para o grupo" visível na página do grupo e no cartão da aba Grupo; na aba "Convites", o estado vazio ganha a ação "Criar link de convite". Manter o rodapé em Membros.

### T3 — Quem entra pelo convite vira avulso, mesmo em grupo "com mensalistas" · **alta**
- Tela do convite: "Quem abrir o link ou ler o QR entra no grupo como jogador. Você muda o papel depois, em Membros." Depois do aceite, Membros mostra "Ponteiro · avulso". O domínio grava sempre `MemberType.DropIn` (`GroupMember.cs`, linha 30), embora o grupo tenha sido criado com "Tem mensalistas fixos? Sim".
- Capturas: `capturas/05-convite-do-grupo.png`, `capturas/08-opcoes-do-membro-tipo.png`.
- É exatamente a queixa do Gabriel ("depois que alguém aceita não está aparecendo como mensalista"). O texto ainda diz "papel" quando o que importa é o **tipo** (mensalista/avulso); "papel" no app é Admin/Co-admin/Placar/Jogador.
- Sugestão: no convite, escolher "Quem entrar por este link entra como: Mensalista | Avulso" (padrão Mensalista quando o grupo tem mensalistas); ou, ao aceitar, avisar o admin "Joao entrou como avulso. Tornar mensalista?" com um toque. Trocar "muda o papel" por "muda para mensalista ou avulso".

### T4 — Membros abre numa aba vazia · **média**
- Tela: "Membros" / "2 membros" e, logo abaixo, aba "Mensalistas (0)" selecionada com "Ninguém aqui ainda."
- Captura: `capturas/07-membros-2-membros-ninguem-aqui.png`.
- O admin que procura quem acabou de aceitar vê "ninguém" e acha que o aceite falhou (combina com T3: todo mundo novo é avulso).
- Sugestão: abrir numa lista única "Todos (2)" com o selo Mensalista/Avulso em cada linha e filtros opcionais; ou abrir na primeira aba que tem gente.

### T5 — A página da rodada (`/r`) se chama "Convite do grupo" · **alta**
- Tela: no cabeçalho da página `/r`, ao lado de "Sacou", o rótulo "Convite do grupo". A página `/c` usa o mesmo rótulo. Vem de uma constante só: `WebTexts.BrandTag = "Convite do grupo"` (`apps/api/src/Sacou.Api/Web/WebTexts.cs`).
- Capturas: `capturas/11-pagina-r-rotulo-convite-do-grupo.png`, `capturas/06-pagina-c-convite-grupo.png`.
- Sugestão: rótulos diferentes, "Entrar no grupo" na `/c` e "Lista da rodada" na `/r`. Na `/c`, mostrar o nome do grupo antes do login (hoje: "Convite para um grupo no Sacou" / "Entre para ver o grupo do convite.").

### T6 — Dois "WhatsApp" parecidos com significados diferentes · **média**
- Textos: convite do grupo "Mandar no WhatsApp" ("Entra no Volei do Gabriel no Sacou: <link>"); rodada "Publicar e compartilhar no WhatsApp" e "Mandar no WhatsApp" ("… Confirma aqui: <link>"); e ainda "Adicionar quem confirmou no WhatsApp". O botão da rodada tem rótulo de acessibilidade "Mandar o link da rodada no WhatsApp", mas o texto visível é só "Mandar no WhatsApp", igual ao do grupo.
- Sugestão: nomear sempre o alvo no texto visível: "Mandar convite do grupo" e "Mandar lista da rodada". Ícones diferentes (pessoas para grupo, calendário para rodada).

### T7 — O admin não tem "Vou" na própria rodada · **média**
- Tela da rodada do admin: "Você é admin", "Ver a lista de 1/12 confirmados", "Mandar no WhatsApp", "Adicionar quem confirmou no WhatsApp", "Sortear times". Nenhum "Vou". O admin (avulso) só entra por "Adicionar quem confirmou no WhatsApp" → "Ainda não confirmaram" → "Você · Avulso" → "Adicionar".
- Capturas: `capturas/10-rodada-admin-sem-botao-vou.png`, `capturas/12-adicionar-quem-confirmou-voce-avulso.png`.
- Sugestão: o mesmo "Vou / Não vou" do jogador no topo da rodada do admin.

### T8 — Três sentidos de "convite" e de "membro" · **média**
- "Convites" (aba de Membros = links do grupo), "Convidado sem conta" / "Adicionar convidado" (pessoa avulsa só da rodada) e "Convite do grupo" (página da rodada). "Buscar membro do grupo" aparece dentro da rodada.
- Sugestão: reservar "convite" para entrar no grupo; na rodada, falar de "lista" e "Adicionar pessoa sem conta" (ou "Adicionar de fora").

### T9 — Não há tela de ajustes do grupo · **média**
- Procurei "ajustes", "configurações" ou o nome do grupo. Achei só "Como jogamos" ("Volei do Gabriel · só admins e co-admins mudam"), que é só regra de jogo e é uma rolagem longa. Nome, dia/horário/local padrão (perguntados na criação), sair e excluir o grupo não aparecem juntos em lugar nenhum ("Sair do grupo" fica escondido em Membros → ⋮ de si mesmo).
- Sugestão: página do grupo com seções fixas: **Membros** (com Convidar), **Rodadas**, **Ajustes do grupo** (nome, padrão da rodada, Como jogamos, sair, excluir).

### T10 — Início fala do organizador para o organizador · **baixa**
- Tela: "Nenhuma rodada marcada." / "Quando o organizador abrir a lista, ela aparece aqui." / "Ver seus grupos", vista pelo próprio admin.
- Captura: `capturas/02-inicio-fala-do-organizador-pro-admin.png`.
- Sugestão: para quem é admin, "Nenhuma rodada marcada. Marcar rodada" e "Convidar para o grupo".

### T11 — Ações escondidas no ícone ⋮ · **baixa**
- Tocar no nome do membro não faz nada; tudo está em "Opções de Joao" (ícone sem texto). A troca para mensalista é imediata e o Joao some da aba "Avulsos" sem aviso.
- Sugestão: a linha inteira abre a folha; depois da troca, um aviso curto "Joao agora é mensalista".

### T12 — Pedidos fora de hora · **baixa**
- Na abertura, o pedido de "nearby devices" do Android, sem explicação. Ao publicar a rodada, o admin recebe "Quer saber quando sair da espera?", que é texto de jogador. O "Pular" do "Seu perfil de quadra" volta a pedir o perfil no próximo login.
- Sugestão: pedir a permissão só quando o recurso for usado; texto de notificação para o admin ("Quer saber quando alguém confirmar?").

### T13 — A lista da rodada não mostra o tipo · **baixa**
- No app, "2 confirmados" lista "1º Joao", "2º Você", sem dizer quem é mensalista. A página `/r` separa "Mensalistas" e "Avulsos".
- Sugestão: o mesmo agrupamento da página `/r` dentro da rodada.

## Onde aparecem os membros de uma rodada fora da tela da rodada

| Lugar | O que mostra |
|---|---|
| Início, cartão da rodada | "1 rodada nos próximos 7 dias." e "1/12 confirmados" (só contagem) |
| Aba Grupo, cartão do grupo | "Próxima: seg, 30/11" e "1/12 confirmados" (só contagem) |
| Grupo → "Rodadas" (toque no cartão) | "Seg, 30/11 · Aberta" e "1/12 confirmados" (só contagem) |
| Página web `/r` (link da rodada) | Os nomes: "Mensalistas 1 · Joao", "Avulsos 0 de 11 vagas", com o rótulo errado "Convite do grupo" |
| Texto do WhatsApp da rodada | Só "12 vagas", sem nomes |

Nenhuma tela fora da rodada lista os **nomes** dos confirmados no app; só a contagem. Dentro da rodada, a lista fica atrás do contador "Ver a lista de N/12 confirmados" e da folha "Adicionar quem confirmou no WhatsApp" ("Ainda não confirmaram"). Membros do grupo não mostra nada da rodada.

## O que funcionou bem

- Criar o grupo em 4 toques, com modelos claros ("Racha organizado" já liga mensalistas).
- A tela "Convidar" é boa: QR grande, "Mostre na quadra para quem chegou.", "Copiar", "Mandar no WhatsApp", "Desativar este link e gerar outro" e "O link vale até você desativar."
- A folha de opções do membro separa bem "Papel" e "Tipo", e a troca para mensalista é imediata; as abas recontam na hora ("Mensalistas (1)").
- O mensalista entra sozinho na lista da rodada nova.
- A página `/r` é clara para o jogador: contagem grande, "Faltam 11. Chama o pessoal!", vagas numeradas, "VOU" / "NÃO VOU".
