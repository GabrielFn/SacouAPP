# Perguntas para o Gabriel

## Abertas
1. Preços dos planos (propostos): Pro do Grupo R$ 12,90/mês ou R$ 99/ano; Sacou+ do Jogador R$ 5,90/mês ou R$ 44,90/ano. Confirma? (Não bloqueia até depois do piloto: planos e paywall saíram do piloto, ADR 0046.)
2. Retenção e base legal (LGPD): nenhum documento define por quanto tempo cada dado fica guardado nem a base legal, inclusive em backups. Pede orientação jurídica. Opções: (1) levar ao advogado ou contador na E6.2, com uma proposta minha para revisão; (2) definir antes. **Recomendação: opção 1.** Não bloqueia até o M6; o inventário fica "a definir".
3. Encarregado de dados (LGPD): `docs/produto.md` exige o canal, mas não diz quem é nem qual o contato. Opções: (1) você mesmo, com um e-mail do domínio do Sacou; (2) terceirizar. **Recomendação: opção 1 no piloto.** Não bloqueia até o M6 (E6.1, política de privacidade).
4. Provedor de IA do resumo: nenhum documento nomeia. Envolve conta e gasto. **Não bloqueia até depois do piloto:** o texto da IA saiu do piloto (ADR 0046).
5. Editor de formação do Pro: como a sobreposição é só aviso (ADR 0010), o editor deixa salvar uma formação inválida? Opções: (1) deixa salvar, mostrando o aviso; (2) não deixa. **Recomendação: opção 1**, coerente com "aviso, nunca bloqueio". Não bloqueia até a tarefa do editor.
6. Sets "livre": `produto.md:75` lista "livre, único, md3, md5", mas as telas 08 e 20 só oferecem 1 set, Melhor de 3 e Melhor de 5, e nenhum documento diz o que é "livre". Opções: (1) fora do MVP, como nas telas; (2) partida sem número de sets, que só termina em "Encerrar partida". **Recomendação: opção 1**; entrar depois só acrescenta um valor a `bestOf`. Não bloqueia agora: a E2.2 aceita 1, 3 ou 5.
7. "Encerrar partida" antes do fim (tela 23): nenhum documento diz quem vence com partida incompleta, o que define quem sai na fila. Opções: (1) vence quem lidera em sets e, se empatar, em pontos; empate total fica sem vencedor e ninguém sai; (2) o admin escolhe sempre; (3) a partida é anulada, sem vencedor. **Recomendação: opção 1.** Não bloqueia agora: o `MatchEnded` da E2.2 aceita as três, e a resposta decide só a chamada, nas E2.6 e E4. **Respondida em 17/11/2026: opção 1 (ver o fim do arquivo).**
9. Tema Sol/Noite (E4.1, 07/11/2026): só no modo quadra, como no canvas, ou modo escuro no app todo? **Recomendação e padrão adotado até a resposta: só na quadra.** Fácil de mudar: os temas usam os mesmos papéis.
10. Fundo do Noite (E4.1, 07/11/2026): `#000000` (canvas, tela 10) ou `#0F1B2D` (`produto.md:151`)? **Recomendação e padrão adotado: seguir o canvas.** Muda só um token.
28. Saudação do Início (E4.4, 10/11/2026): "Fala!" sem o nome até existir o perfil (E3.17). **Recomendação e padrão adotado.**
29. Entrada das notificações (E4.4, 10/11/2026): um sino no cabeçalho do Início abre a tela 28; o canvas não tem esse sino. **Recomendação e padrão adotado.**
26. Admin reduz as vagas com a lista cheia (E3.4, 10/11/2026): ninguém sai da lista; a espera só anda quando sobrar vaga. **Recomendação e padrão adotado.**
34. Interruptores da tela 04a (E4.5, 12/11/2026): a tela tem "Placar" e "Jogo", mas o catálogo só tem `scoring.enabled`. **Recomendação e padrão adotado: um bloco só, "Jogo", como na tela 18.**
35. Página do link de convite (E4.5, 12/11/2026): era da E4.16, que saiu do piloto. **Recomendação e padrão adotado: a página web da E3.12 ganha a rota do convite.**
36. Fila, vencedor bate X vitórias com só um time esperando (E2.12): (1) sai o vencedor e o perdedor fica; (2) sai o perdedor, como sempre. **Recomendação e padrão adotado: 1** (com três times na noite, é a única em que o interruptor faz efeito).
37. Fila, "sempre o time inteiro" com só avulsos esperando (E2.12): (1) remonta o time com os avulsos e completa com quem perdeu; (2) ninguém sai; (3) igual ao automático. **Recomendação e padrão adotado: 1.**
38. "Vencedor também sai" em grupo novo (E2.12): (1) desligado, com X = 3 pronto para ligar; (2) ligado, como no exemplo da tela 18. **Recomendação e padrão adotado: 1.**
39. "Não sei" na nota do membro (E3.17): **recomendação e padrão adotado: marca como revisado, sem nota.**
40. Apelido obrigatório? A tela 27 tem "Pular" (E3.17): (1) o app grava o primeiro nome do login, editável, e pede o apelido a quem entrou por e-mail antes de entrar num grupo; (2) "Sem apelido"; (3) obrigatório. **Recomendação e padrão adotado: 1** (a API serve às três; muda só a E4.3).
   **Mudado pelo Gabriel em 01/12/2026 (R106): apelido obrigatório no primeiro acesso, sem Pular.**
41. Posições no feminino nas telas 19 e 19b, sem gênero na API (E3.17): **recomendação e padrão adotado: masculino no piloto, ajustar as telas.**
42. A exportação da E3.16 inclui a nota dada pelo admin? (E3.17): **recomendação e padrão adotado: não; a dúvida de LGPD vai para a E6.2.**
43. Texto da tela 21a ("pode criar a conta depois") promete a reivindicação, que ficou para depois do piloto (E3.5): (1) trocar por "Ele entra como avulso nesta rodada"; quem criar a conta começa um histórico novo; (2) manter o texto e juntar à mão; (3) antecipar a reivindicação. **Recomendação e padrão adotado: 1** (muda só o texto na E4.6).
44. Ao remover um convidado (E3.5): (1) o nome é apagado na hora e o histórico mostra "Ex-jogador"; (2) o nome fica enquanto o grupo existir. **Recomendação e padrão adotado: 1** (minimização, igual à exclusão de conta da E3.16).
27. Até quando o jogador responde a presença (E3.4, 10/11/2026): até o horário da rodada; depois, só o admin. **Recomendação e padrão adotado.**
30. Tela de membros antes dos nomes (E4.5, 10/11/2026): (1) mostrar "Você" e "Membro desde 12 out" e esconder "Remover outra pessoa" até haver nome (E3.17); (2) liberar o remover mesmo sem nome; (3) fazer a E3.17 antes. **Recomendação e padrão adotado: opção 1.**
31. Pix antes da E3.10 (E4.5, 10/11/2026): (1) esconder chave e forma até a E3.10; (2) mostrar o campo sem guardar; (3) pôr a E3.10 antes da E4.5. **Recomendação e padrão adotado: opção 1.**
32. Destino de "Criar grupo" (E4.5, 10/11/2026): (1) membros (tela 19), para convidar; (2) "Como jogamos" (tela 18); (3) lista de grupos. **Recomendação e padrão adotado: opção 1** (tela 18 até a Parte 2; tela 06 quando a E4.6 chegar).
33. Endereço do link de convite (E4.5, 10/11/2026): precisa de um domínio (conta, com você). (1) `EXPO_PUBLIC_INVITE_BASE_URL`, cadastrada quando houver domínio; sem ela, os botões de convite somem; (2) esquema do app `sacou://convite#token` até lá (só abre em quem já tem o app). **Recomendação e padrão adotado: opção 1.**

## Respondidas

## 19/11/2026: perguntas do M5 (96 a 178), respostas do Gabriel (página "Perguntas do M5")

Concordo com as recomendações, menos a **125** (opção 3: sem domínio no piloto) e a **126** (opção 2: primeiros nomes para todos na página da rodada). Consequências: a E3.12 Parte 2 mostra os apelidos na página `/r/{code}` sem login (atualizar `dados-pessoais.md`, o modelo de ameaças e o plano; o `PublicRoundSummary` da Parte 1 não tem nomes, e o teste por reflexão terá de mudar com a decisão citada); sem compra de domínio, a página e o convite ficam no `run.app` até depois do piloto. A 96 vira trabalho novo (reservas no banco pela Escalação do pré-jogo), registrado em `pendencias.md`.

110. Como o push tenta de novo sem Hangfire (o Cloud Run para a CPU fora das requisições e o Neon Free estoura a cota se for consultado a cada poucos minutos): (1) envio na própria requisição e, só quando sobra trabalho, uma tarefa com hora marcada no **Cloud Tasks**, mais uma varredura diária no Cloud Scheduler (grátis); (2) envio na requisição e Cloud Scheduler a cada 15 min das 7h às 23h (grátis, mas gasta ~40% da cota do Neon); (3) só na requisição, sem infraestrutura nova (a nova tentativa espera a próxima escrita, às vezes horas); (4) Hangfire com uma instância sempre ligada (pago). **Recomendação: 1.** Trava só a Parte 2. **Resposta (19/11): opção 1** (Cloud Tasks e varredura diária).
111. Contas e segredos (você cria; eu nunca vejo o valor): (a) no expo.dev, ligar a segurança reforçada do push e criar um token de acesso, que você grava no Secret Manager como `sacou-expo-access-token-test` e `sacou-expo-access-token-prod` (nome do segredo para a API: `SACOU_EXPO_ACCESS_TOKEN`); (b) no Firebase (`sacou-79493`), gerar a chave da conta de serviço do FCM V1 e enviá-la às credenciais Android do EAS (fica só no Expo, nunca no repositório); (c) rodar `scripts/gcp/setup-notifications.sh` no Cloud Shell (fila, conta `sacou-tasks-invoker`, papéis, job diário). Opções: (1) fazer antes da Parte 2; (2) deixar para o teste no celular do M5, com a Parte 2 mergeada usando o envio desligado. **Recomendação: 1.** **Resposta (19/11): opção 1**; ação do Gabriel antes da E3.11 Parte 2, guiada pelo orquestrador.
112. O que aparece na tela de bloqueio: (1) "Você saiu da espera" e "Entrou no {grupo} · sáb 8h", sem o local; (2) só "Você tem novidade no Sacou", sem grupo; (3) com o local, como na tela 28. **Recomendação e padrão adotado: 1** (o local é texto livre que pode citar endereço ou pessoa e passaria pelo Google e pela Apple). **Resposta (19/11): a recomendação.**
113. O card da tela 28 promete avisar "quando a lista abre, quando você sai da espera e quando os times saem", e a tela tem também votação e MVP: (1) a E3.11 entrega só a promoção (o aceite) e cada outro tipo entra com a sua tarefa (lista abriu com a tarefa agendada do Cloud Tasks na abertura da janela dos avulsos; times quando o admin confirma o sorteio; votação e MVP com a E3.18), registrados em `pendencias.md`; (2) trocar o texto do card para só "quando você sai da espera" no piloto; (3) pôr "lista abriu" e "times sorteados" já na E3.11 (mais uma parte). **Recomendação e padrão adotado: 1.** **Resposta (19/11): a recomendação.**
97. **Fórmula do MVP do dia pelos dados, no piloto (sem rating):** (1) maior saldo; empate por aproveitamento, depois maior sequência, depois mais partidas; (2) uma nota com pesos (por exemplo, saldo + 5 × vitórias); (3) maior aproveitamento com um mínimo de metade das partidas, empate pelo saldo. **Recomendação e padrão: 1** (é o número que a tela 12 mostra, "+34 de saldo", fácil de explicar; a versão da fórmula vai na resposta, então trocar depois recalcula tudo). Na areia, o MVP é a dupla ou o quarteto em 1º no ranking do dia, como a tela 12b. **Resposta (19/11): a recomendação.**
98. **Semente do rating quando o admin muda a nota depois:** (1) o rating é refeito do zero com a nota atual (correção recalcula tudo; guarda a semente usada para a calibração); (2) a semente fica congelada na primeira partida do membro e a nota nova não mexe no rating. **Recomendação e padrão: 1** (determinístico e simples; ninguém vê o rating no piloto). **Resposta (19/11): a recomendação.**
99. **"Presença" da cartinha (tela 15, "92%"):** (1) rodadas em que jogou ÷ rodadas jogadas do grupo (não canceladas, com pelo menos uma partida terminada) desde que entrou no grupo; (2) presenças confirmadas na lista ÷ rodadas do grupo; (3) tirar do piloto. **Recomendação e padrão: 1** (vem do placar, como diz a tela: "Os números vêm do placar"; não depende da lista de presença estar ligada). **Resposta (19/11): a recomendação.**
125. Domínio próprio para a página da rodada e do convite (E3.12, 19/11/2026; resposta 89: "quando a E3.12 for aos jogadores"; gasto novo): (1) comprar `sacou.com.br` no Registro.br (~R$ 40/ano) antes de levar o link aos jogadores, e a página funciona no `run.app` até lá; (2) `sacou.com.br` e `sacou.app` (~R$ 150/ano juntos, `plano-mvp.md:62`); (3) piloto inteiro no `run.app`, domínio depois. **Recomendação: 1.** O link já mandado com `run.app` continua valendo. Não trava nenhuma parte. **Resposta (19/11): opção 3**, piloto inteiro no `run.app`, domínio depois.
126. Nomes na página aberta sem login (E3.12): a tela 01 mostra os nomes, mas o inventário de dados e a tela 02 dizem que o nome só aparece para o grupo. (1) sem nomes para quem não é membro logado: contagem e vagas preenchidas ou abertas; os nomes aparecem depois do login de quem é do grupo; (2) primeiros nomes para todos, como na tela 01; (3) iniciais. **Recomendação e padrão adotado: 1.** **Resposta (19/11): opção 2**, primeiros nomes (apelidos) para todos na página, como na tela 01.
127. O link da rodada põe no grupo quem ainda não é membro (E3.12): (1) sim, como avulso, até o início da rodada, com as regras do convite (removido não volta, tetos); (2) não, só membros confirmam pelo link, e os outros precisam do convite antes. **Recomendação e padrão adotado: 1** (é o fluxo do `produto.md:115`; a opção 2 dobra os passos de quem ainda não está no Sacou). **Resposta (19/11): a recomendação.**
128. "Entrar com Apple" na página web (E3.12): pede conta de desenvolvedor da Apple (US$ 99/ano) e o domínio. (1) só Google e e-mail na web no piloto; (2) Apple também. **Recomendação e padrão adotado: 1** (resposta 58: piloto só Android; quem tem iPhone entra pela web com Google ou e-mail). **Resposta (19/11): a recomendação.**
129. Apelido de quem entra pela primeira vez pela web (E3.12): (1) um campo antes de confirmar, já preenchido com o primeiro nome do Google e editável (como a resposta 40 no app); (2) usar o primeiro nome sem perguntar; (3) sem apelido, aparece como "Jogador". **Recomendação e padrão adotado: 1.** **Resposta (19/11): a recomendação.**
130. Quem recebe o link da rodada para compartilhar (E3.12): o link põe gente no grupo (pergunta 127), e convidar é do Admin e do Co-admin. (1) só Admin e Co-admin; (2) qualquer membro. **Recomendação e padrão adotado: 1.** **Resposta (19/11): a recomendação.**
140. Quando a rodada "termina" para abrir a votação (E3.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E3.18.md`](tarefas/E3.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
141. Empate de votos e de saldo (E3.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E3.18.md`](tarefas/E3.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
142. Ninguém votou (E3.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E3.18.md`](tarefas/E3.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
143. Grupo com MVP pelos dados e votação ligados (E3.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E3.18.md`](tarefas/E3.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
144. O que aparece depois que fecha (E3.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E3.18.md`](tarefas/E3.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
145. Mudar o voto antes de fechar (E3.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E3.18.md`](tarefas/E3.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
146. Guardar quem votou em quem (E3.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E3.18.md`](tarefas/E3.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
150. O que "Encerrar rodada · fecha a noite toda" faz (E4.12, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.12.md`](tarefas/E4.12.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
151. "Encerrar rodada" pelo menu com partida em andamento (E4.12, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.12.md`](tarefas/E4.12.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
152. Entrada pela tela da rodada (E4.12, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.12.md`](tarefas/E4.12.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
153. Entrada pelo Início (E4.12, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.12.md`](tarefas/E4.12.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
160. De quem é a cartinha que se abre no piloto (E4.13, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.13.md`](tarefas/E4.13.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
161. Cor do avatar (E4.13, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.13.md`](tarefas/E4.13.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
162. Glifo de posição na cartinha (E4.13, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.13.md`](tarefas/E4.13.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
163. Nome no topo da tela 14 e estado vazio (E4.13, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.13.md`](tarefas/E4.13.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
164. "WhatsApp" e "Salvar" da tela 15 (E4.13, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.13.md`](tarefas/E4.13.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
170. Como a tela 12 leva à votação (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
171. Escolha inicial e confirmação na 12a (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
172. Votar sem internet (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
173. Linha do candidato na areia (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
174. MVP da votação na areia e o que o resultado mostra (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
175. Partida sem vencedor no ranking da areia (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
176. Arredondamento do prazo "fecha em N h" (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
177. Ordem dos candidatos na 12a (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
178. Guardar a votação no aparelho para abrir offline (E4.18, 19/11/2026): opções e **padrão adotado** na seção de perguntas de [`docs/estado/tarefas/E4.18.md`](tarefas/E4.18.md). Não trava a Parte 1. **Resposta (19/11): a recomendação.**
96. Banco de reservas na quadra (teste no celular de 18/11/2026): a tela 23a (Trocar jogador) só funciona com alguém no banco, e o banco só existe com time de mais de 6 (resposta 79). Mas o sorteio sempre faz times de 6 e manda quem sobra para as reservas da fila (`docs/dominio/sorteio.md`), então numa rodada comum ninguém fica no banco e a 23a nunca aparece. Opções: (1) com a fila desligada, quem sobra entra no banco dos times (14 confirmados = 7 x 7, com 1 no banco de cada); (2) a Escalação do pré-jogo deixa pôr reservas no banco de um time; (3) manter como está (a troca é só para treino com time maior). **Recomendação: 2**, porque vale com ou sem fila e não muda o sorteio. **Resposta (19/11): opção 2** (a Escalação do pré-jogo deixa pôr reservas no banco de um time).
- **Folha do autor do ponto (19/11/2026, no celular):** o toque fora da folha (tela 31) só fecha, como "Pular"; não marca ponto nem reabre a folha. E a folha cabe sem rolagem em paisagem. Muda o ADR 0066 (antes a faixa da quadra acima da folha seguia marcando ponto). Correção no `fix/landscape-sheets-clipping`.
- **Produção (19/11/2026):** não subir a produção agora. "Não faz sentido entrar em produção se o app não terminou, com certeza vamos mudar muitas coisas." A produção só sobe perto do piloto (M7), com nova aprovação. Pedidos de deploy da produção que ficarem pendentes no GitHub não são aprovados; o teste segue com deploy automático.
- **Posições na quadra (13/11/2026, no teste no celular):** cada jogador é um círculo na cor do time com o número da posição, no ponto exato da formação, e o nome pequeno ao lado: embaixo por padrão, e onde não atrapalhar quando os pontos estão perto (nunca sobre outro círculo ou nome). Substitui o chip com nome. Entra no PR #78, antes do merge. ADR 0052. Depois de três rodadas com o nome "no lugar livre mais próximo" (os nomes ficavam entre dois círculos), o Gabriel escolheu a regra fixa: nome sempre logo embaixo do próprio círculo, em cima só sem espaço; e os círculos nunca são afastados, mesmo quase sobrepostos ("se vc afastar os circulos a rotação vai ficar errada"). Aceitou o visual no celular em 13/11/2026.
- **Tamanho da quadra na paisagem (13/11/2026):** placar com cerca de 38% da altura da zona (era 45%) para a meia quadra crescer cerca de 20%; a meia quadra encosta na rede. ADR 0052.
- **Sem trava na quadra (13/11/2026):** o cadeado sai ("ele não vai saber que tem que segurar o cadeado"). O Menu abre com um toque; o voltar do Android continua bloqueado na quadra (padrão do orquestrador), e sair é pelo Menu. Feito na correção da E4.9.
- **Paisagem da E4.17 (13/11/2026):** layout do esboço aprovado, telas filhas da quadra também em paisagem, sem o toast "+1", nomes com primeiro nome + inicial quando repetem, "Inverter lados" só com a quadra aberta, aviso de bateria some com "Entendi" ou no carregador. Detalhes em `docs/estado/tarefas/E4.17.md`, seção 8.
- **Modo quadra em paisagem (13/11/2026, no teste no celular):** a quadra fica sempre em paisagem, travada; o resto do app continua em retrato. Os defeitos de lógica do teste (fim do set, trava, vibração do fim do set) são corrigidos já, na E4.9; os de layout (nomes sobrepostos, faixa cortada) vão para a paisagem, na E4.17, cujo layout o analista propõe e o Gabriel aprova. Testar com nomes longos.
- **Revisão das telas do piloto (12/11/2026, pelo celular):** fila com três modos e "vencedor também sai" (resposta 3-2); votação do MVP só de quem jogou, sem votar em si, 24 h, secreta, empate pelo saldo (4-a); areia rei da quadra com duplas ou quartetos, vencedor fica e ranking do dia (5-1). Telas de `design/mvp/` aprovadas, inclusive 09a, 09b e 09c. ADR 0048.
- **Nota e rating (11/11/2026, pelo celular):** a nota inicial é do admin, e o jogador só sugere; rating OpenSkill por partida, que o jogador não vê e que fica escondido no piloto. ADR 0047.
- **Escopo do piloto (11/11/2026, pelo celular):** saem texto da IA e story, foto da cartinha, placar ao vivo, planos e paywall, Pix, reivindicação do convidado, links que abrem o app e o QR do placar; o Resumo sem IA fica; o Placar assume a quadra; sincronização a cada ponto. ADR 0046.
- **Perguntas 20 a 25 (10/11/2026), todas na opção 1:** 20: fora da quadra sem internet, o app mostra os dados guardados de até 7 dias com a faixa "Sem conexão · atualizado há X" (o Gabriel questionou o valor do offline; o ganho principal são os nomes no placar, E4.7). 21: os modelos prontos ligam o que diz a tabela do D4 de `docs/estado/tarefas/E3.3.md`. 22: "Aplicar modelo" troca os padrões do grupo, sem mexer em dia, horário, local, vagas e valores. 23: o Co-admin edita "Como jogamos", inclusive o dinheiro. 24: mensalistas que sobram vão para a espera, à frente dos avulsos. 25: mensalista que desistiu e volta vai para o fim da espera.
- **Modelo da E3.4 Parte 2 (10/11/2026):** Sonnet, como manda a tabela do `CLAUDE.md` (o analista recomendava Opus).
- **Grupos, perguntas 16 a 19 (09/11/2026):** todas na opção 1, a recomendada. 16: o Co-admin faz tudo do dia a dia, mas não promove, rebaixa nem remove Admin ou Co-admin. 17: o link de convite vale até ser revogado. 18: entrar pelo link não precisa de aprovação. 19: quem foi removido não volta pelo link; só se o admin readmitir pelo menu "⋯" da tela 19.
- **Senha mínima, pergunta 12 (08/11/2026):** 6 caracteres, o padrão do Firebase. Nada a ajustar no console. A E4.3 mostra a regra dos 6 na tela de cadastro.
- **E-mail verificado, pergunta 11 (08/11/2026):** não exigir no login por e-mail e senha. Confirma a decisão da E3.1 (ADR 0036, D3): a API aceita token com `email_verified` falso.
- **Firebase, pergunta 13 (08/11/2026):** ID do projeto Firebase: `sacou-79493` (08/11/2026). Fica em `Firebase:ProjectId`, no `apps/api/src/Sacou.Api/appsettings.json` (E3.1). Pacote Android: `com.sacou.app`.
- **Líbero nas telas 09 e 10, pergunta 14 (08/11/2026):** opção 1: o chip do líbero ocupa o lugar do central que ele cobre, com cores invertidas e selo "Lí"; o "L" segue sendo do levantador. Libera a Parte 4 da E4.9.
- **Build de teste no celular, pergunta 15 (08/11/2026):** Android, APK de teste pelo EAS com conta grátis da Expo, criada pelo Gabriel no fim da Parte 3 da E4.9 (login por `! npx eas login`).
- **Bateria e paisagem (08/11/2026):** os dois entram no M4, como a tarefa nova E4.17. O design não tem a paisagem: o analista da E4.17 propõe o layout para o Gabriel aprovar.
- **Firebase, pergunta 8 (08/11/2026):** o Gabriel criou o projeto no Firebase. Pacote Android e Bundle ID iOS: `com.sacou.app` (definitivo depois da publicação nas lojas). O `google-services.json` e a chave da conta de serviço ficam fora do repositório (`D:\segredos\sacou\`) até a E3.1 definir o formato de `SACOU_FIREBASE_SERVICE_ACCOUNT` e a E4.3 ligar o Firebase no app (`app.json`, `.gitignore` e restrição da chave de API ao pacote). Nada cadastrado no GitHub ainda. A E3.1 está desbloqueada.
- **Reducer pattern no app (07/11/2026):** vira a regra 4 de `docs/padroes/frontend.md`: `useReducer` com ações tipadas e reducer puro para estado com transições; modo quadra só com o reducer do motor; dados do servidor no TanStack Query.
- **Regras do front-end (07/11/2026):** estado com registro único, layout só com unidades relativas e programação orientada a interfaces (`docs/padroes/frontend.md`). Ele concordou com a única exceção: pisos de acessibilidade em dp (toque ≥ 44 e linha fina), que a escala nunca reduz.
- **Estatísticas, E2.9 (03/11/2026):** sequência é vitórias seguidas; partida encerrada sem vencedor quebra a sequência; "time" no Resumo é a cor (lado A/B). Fecha a pendência de `revisao-mvp.md:43`.
- **Ponto individual, E2.8 (03/11/2026):** o app barra combinações impossíveis (Ace só de quem sacou o rali; líbero nunca leva Ace nem Bloqueio); autor só preenchido com a partida aberta; sem apagar autor, só trocar ou DESFAZER.
- **Correções, E2.7 (03/11/2026):** "Trocar sacador" troca só o time que saca, sem girar ninguém, e no 0–0 corrige também quem começou o set; DESFAZER desfaz a última ação, seja ela qual for.
- **Fila, E2.6 (03/11/2026):** todos do time podem sair, inclusive banco e líbero, e quem entra no lugar do líbero vai para o fim do banco; empate em "mais partidas seguidas" desempata por mais partidas na rodada e depois por ordem de chegada; "Nível" fora do MVP; só saída parcial automática no MVP, sem o interruptor, "N fixo" nem "vencedor sai após X vitórias".
- **Líbero, E2.11 (03/11/2026):** entrada e saída calculadas, sem evento (amplia a exceção a `decisoes.md:26`, já anotada); cobre os dois centrais, alternando; só no 5x1 e no 6x2, então o grátis fica sem líbero.
- **Banco, E2.5 (02/11/2026):** só Manual no MVP. "Sai quem saca" não tinha definição nos documentos nem padrão na internet, e foi para `docs/ideias.md`. Isso dispensa as perguntas sobre o momento da troca, o levantador e a exceção a `decisoes.md:26`. A linha "Banco" saiu da tela `AjustesGrupo`.
- **Cópia das formações, E2.4 (02/11/2026):** número `formationsVersion` no evento e catálogo imutável por versão, em vez da cópia completa. Exceção a `decisoes.md:26`, já ajustado; a cópia real entra junto com o editor do Pro.
- **Líbero ligado no MVP (02/11/2026):** entra, contra a recomendação. Vira a tarefa E2.11, no M2 e antes do porte em C#. Faltam o controle em "Avançado" e a tela: `produto.md:94` prevê, mas o design não tem.
- **Toque em dois jogadores na tela 22 (02/11/2026):** troca a ordem oficial (`lineup`), e o alerta trata só de funções, como "Levantadores não estão opostos". O texto "Lia e Ana estão fora de ordem" (`Escalacao.dc.html:91`) muda na E4.8.
- **Rotação do set seguinte, E2.3 (02/11/2026):** opção 1, continua de onde parou. Definitivo. O app só troca o lado do desenho; a escolha está isolada em `chooseNextSetZones` (ADR 0024).
- **Primeiro saque do set decisivo, E2.3 (02/11/2026):** opção 2, sorteio no set decisivo de md3 e md5; nos demais sets, alterna. `confirmSetEnd` aceita `firstServer` de fora, e a interface do sorteio é da E4.10. `rotacoes.md:40` corrigido.
- **Time sem 6 jogadores, E2.3 (02/11/2026):** opção 1, rotação desligada (`rotations.<lado>: null`), e o app mostra só o time que saca. Decide o que as E4.7 e E4.8 mostram.
- **Porta do Ryuk (01/11/2026):** risco aceito por ora, sem mudança na máquina (ADR 0020).
- **Empate lateral (01/11/2026):** seguir a FIVB 2025-28, regra 7.4.3.2 ("level with"): empate lateral é permitido, como o frente/fundo. Corrige `rotacoes.md`, o explorador e o validador na E1.2. O texto de edições anteriores, para o modo Clássico, não foi conferido.
- **Actions no GitHub (01/11/2026):** o orquestrador configurou, com autorização: SHA obrigatório e só as 5 actions usadas hoje.
- **Aviso de CVE (01/11/2026):** só alertas do Dependabot, já ligados. Sem execução agendada: a validade do `zod` continua sendo cobrada só em execução com código.
- **Postgres local na E0.6 (01/11/2026):** Docker Desktop, instalado pelo Gabriel. Recusados os binários da EDB, porque `bin\postgres.exe` não tem assinatura, e o Postgres só na CI.
- **Disco D: (01/11/2026):** "use o disco local D quando precisar". O orquestrador leu isso como autorização para pôr no D: os temporários, os caches e, se o C: ficar abaixo de 2 GB livres, o disco de imagens do Docker. Quem move o disco é o orquestrador.
- **`zod` na E0.9 (01/11/2026):** exceção aceita até 31/01/2027 para GHSA-mrhx-c7xc-m3w5 no `zod` 3.25.76, que vem do `@expo/cli` e não entra no bundle. Análise no ADR 0007; um teste reprova a exceção vencida.
- **`testador.md` (01/11/2026):** autorizada a correção do caminho das formações.
- **Proteção da `main` (30/10/2026):** repositório privado e grátis, sem bloqueio imposto pelo GitHub; o orquestrador só faz merge depois de conferir a CI verde.
- **E0.5 travada (30/10/2026):** enxugar o `docs/backlog.md`: só o mapa de marcos e uma regra curta remetendo ao `CLAUDE.md`, com mais uma revisão.
- **Livre e 6x0 (30/10/2026):** um botão só na interface, "Livre / 6x0".
- **Cadência das sessões:** o plano fala em "4 horas" (linha 10) e "diária" (E0.7), e `docs/decisoes.md` em "quando quiser". O Gabriel decidiu: sessões manuais e E0.7 para depois (`PROMPT-INICIAL.md`). O orquestrador decidiu que o plano só muda quando a E0.7 for retomada.

## Decidido pelo orquestrador
- **CI verde antes da E0.4:** ver [ADR 0003](../arquitetura/adr/0003-local-validation-before-ci.md).

## 14/11/2026: cobrança do GitHub Actions
- **Pergunta:** desde 14/11, madrugada, todo job da CI cai em 2 s com "recent account payments have failed or your spending limit needs to be increased". Sem CI nenhum PR entra (#81 e #82 prontos). **Resposta (14/11):** o Gabriel mudou o plano no GitHub; a CI voltou no mesmo dia.

## 14/11/2026: E4.6 (rodadas no app), padrões adotados, nenhuma trava a Parte 1
Detalhes e opções no fim de `docs/estado/tarefas/E4.6.md`. Os números 43 e 44 são da E3.5 (PR #82).
45. "Publicar e compartilhar no WhatsApp" antes da página da rodada (E3.12): **padrão: publicar e abrir o WhatsApp com o texto da rodada, sem link até a E3.12.**
46. Estados da presença que a tela 26 não desenha (sem resposta, espera, janela fechada, começada, cancelada): **padrão: o mesmo cartão escuro com título e linha da tabela D7.**
47. Ver e tirar alguém da lista na tela 06: **padrão: tocar em "N confirmados" abre a lista, cada linha com "Tirar" e confirmação.**
48. "Criar grupo" leva à tela 20 ("Nova rodada"), não à 06, pois o grupo novo ainda não tem rodada: **padrão adotado.**
49. "Abrir no WhatsApp do grupo" (tela 26): **padrão: esconder no piloto**, ideia do campo de link em `docs/ideias.md`.

## 14/11/2026: respostas do Gabriel ("concordo com as recomendações")
- 43 a 49: valem os padrões adotados (opção 1 em cada uma).
- 50. Círculo colado na rede cai sob a coluna "Desfazer"/"Corrigir": **(1) empurrar o mínimo para fora da coluna, como hoje** (`leaveColumn` em `marker-placement.ts`); é a única exceção à regra "o círculo nunca sai do lugar" (ADR 0052).
- 51. "Inverter lados" fecha o menu sozinho: **sim** (feito no PR #81).
- Nome do sacador escondido sob a faixa da fila com os lados invertidos: **aceito, não corrigir** ("é um problema muito pequeno para perdermos tempo").

## 14/11/2026: E3.6 (sorteio), respostas do Gabriel: todas as recomendações
52. Reservas são os últimos a confirmar. 53. Com menos de dois times completos, dois times de n/2. 54. O sorteio exige internet no piloto. 55. Medidor: ≤ 0,2 "ótimo", ≤ 0,5 "bom", acima "desequilibrado". 56. A API aceita "separados", mas a tela 07 do piloto só tem "Travar dupla"; equilibrar por posição fica para depois. Detalhes em `docs/estado/tarefas/E3.6.md`, seção 7.

## 15/11/2026: E4.3 (login, perfil rápido e conta), perguntas 57 a 62
Detalhes e opções em `docs/estado/tarefas/E4.3.md`, seção "O que precisa do Gabriel". A Parte 1 (código e testes com o falso) e a Parte 2 andam antes das respostas.
57. Acessos no Firebase e no Google Cloud (provedores, SHA-1/SHA-256, `google-services.json`, restrição da chave) e como o build recebe o arquivo: **recomendado: variáveis do EAS e `.env` local apontando para `D:\segredos\sacou\`.**
58. iOS e "Entrar com Apple" no piloto (US$ 99/ano): **recomendado: piloto só no Android.**
59. Exportar dados sem e-mail: **recomendado: gerar o arquivo e abrir a folha de compartilhar.**
60. "Nome" na tela 30: **padrão adotado: trocar por "Apelido".**
61. Folha de e-mail e senha e topo da tela 02 sem canvas: **padrão adotado: os textos do plano.**
62. Termos e Política: **padrão adotado: links por variável; o piloto com jogadores reais só abre com a E6.1 publicada.**
- Também: a E4.3 Parte 3 (telas 30a e 30b) depende da E3.16 (API de exportar e excluir), que é do M6. Para fechar o M3, **recomendado: adiantar a E3.16 para o M3.**
- **Respostas do Gabriel (15/11):** 57: **versionar o `google-services.json`** (contra a recomendação e a pergunta 8; a restrição da chave de API ao pacote `com.sacou.app` e ao SHA-1, passo (d), passa a ser obrigatória antes do commit do arquivo, e o gitleaks precisa de exceção só para esse arquivo, com leitura obrigatória do revisor). 58: **piloto só no Android**. 59: **gerar arquivo e abrir a folha de compartilhar**. E3.16: **adiantada para o M3**. 60 a 62: valem os padrões adotados.

## 15/11/2026: E3.16 (exportar e excluir a conta), perguntas 63 a 65, padrões adotados
Detalhes em `docs/estado/tarefas/E3.16.md`, seção 9. Nenhuma trava a Parte 1. O ADR 0056 fica com a E3.16 e o da E4.3 passa a 0057.
63. Quem apaga a conta no Firebase: **padrão: o app chama `user.delete()` depois do 204; a API guarda o hash do UID e responde 410 a um login posterior.** A alternativa (FirebaseAdmin na API) pediria o segredo `SACOU_FIREBASE_SERVICE_ACCOUNT` e trava a Parte 2.
64. O último membro com conta exclui a conta e o grupo tem convidados sem conta: **padrão: os nomes dos convidados são apagados.**
65. Exportar exige login recente: **padrão: não, só excluir.**

## 15/11/2026: rate limiting na API (pergunta 66)
66. A API não tem limite de requisições por usuário (achado da revisão do PR #91: o sorteio custa até ~0,4 s de CPU por chamada, e qualquer usuário cria um grupo). Opções: (1) limite por usuário no ASP.NET Core (`AddRateLimiter`, janela fixa por `MemberId`/UID) antes do piloto, como tarefa pequena na E5.3; (2) só no proxy do Railway; (3) aceitar o risco no piloto fechado. **Recomendação: 1.** Até a resposta, o risco fica registrado, não aceito, em `modelo-de-ameacas.md`.

## 16/11/2026: cobrança do GitHub Actions de novo
- **Pergunta:** desde 16/11, todo job cai com "recent account payments have failed or your spending limit needs to be increased". Sem CI nenhum PR entra. Prontos esperando a CI: **#100** (E4.6 Parte 3: revisão e testador aprovaram, SHA `31867fe`); **#101** (E3.16 Parte 2: em revisão; o último run com CI, `4b03a43`, só teve 3 testes de integração de preparo errados, corrigidos em `8004762`). Ação do Gabriel: Settings → Billing & plans. Depois, o orquestrador roda de novo (`gh run rerun <id>`).

## 16/11/2026: minutos do GitHub Actions
A cota do plano Free acabou e o Gabriel não quer pagar. Opções: (1) runner no PC dele, (2) repositório público, (3) gastar menos minutos, (4) bateria local como portão. **Resposta do Gabriel (16/11): repositório público**, com o e-mail de autor dos commits visível, risco aceito. Feito no ADR 0058.

## 16/11/2026: fechamento do M3 (relatório em `relatorios/M3.md`)
67. Riscos registrados sem dono, todos pequenos (revisão do M3, M3-B2): o seletor do Google que devolve a mesma conta; `user.delete()` e `signOut` falhando juntos; um 410 antes da primeira resposta do Firebase; duas conexões por aceite de convite ou criação de grupo. **Recomendação: aceitar os três do celular no piloto e resolver o das conexões junto com a pergunta 66.**
68. Teste da E4.3 no celular: precisa dos passos do console do Firebase e da API em `https:`. Opções: (1) primeiro deploy (E5.1) no começo do M4, com o limite de requisições antes; (2) túnel temporário (conta grátis nova); (3) esperar a E5.1 na ordem normal. **Recomendação: 1** (deploy em produção precisa do ok do Gabriel).
- A pergunta 66 (limite de requisições) segue aberta e virou condição da E5.1 na revisão do M3.

## 17/11/2026: respostas do Gabriel ("pode seguir com a recomendação das perguntas")
- 66 (limite de requisições): **opção 1**, limite por usuário no ASP.NET Core (`AddRateLimiter`, janela fixa por UID ou `MemberId`) nas rotas da condição 1 da revisão do M3, como tarefa pequena antes da E5.1. Junto, resolver as duas conexões por aceite de convite (pool).
- 67 (riscos sem dono): os três do celular **aceitos no piloto**; o das duas conexões vai com a 66.
- 68 (teste da E4.3 no celular): resolvida pelo teste local pelo cabo (#112 a #114); falta só o 302.
- 7 ("Encerrar partida" antes do fim): **opção 1**, vence quem lidera em sets e, se empatar, em pontos; empate total fica sem vencedor e ninguém sai.
- **M4 liberado.** O primeiro deploy em produção (E5.1) ainda pede o ok explícito do Gabriel na hora.
- Pendente com o Gabriel antes da loja: conferir os termos do Gemini para uso comercial do ícone (ADR 0059).

## 17/11/2026: M4, perguntas 69 a 73 (padrões adotados; nenhuma trava a Parte 1)
Detalhes em `docs/estado/tarefas/E3.7.md` (69 e 70) e `docs/estado/tarefas/E4.7.md` (71 a 73).
69. E3.7: conferências que dependem de dado que muda durante a rodada (presença, plano da fila, plano Pro; lista 3.1, item 5): (1) não recusar, risco aceito; (2) recusar, com risco de travar a sincronização de um celular honesto. **Recomendação e padrão: 1.** Precisa da resposta antes do merge da E3.7 Parte 2.
70. E3.7: quantas quadras por rodada no piloto: (1) uma, um segundo celular recebe recusa e o app oferece assumir; (2) várias. **Recomendação e padrão: 1.**
71. E4.7: "Confirmar e compartilhar" da tela 07, imagem ou texto: **recomendação e padrão: texto agora, imagem depois.**
72. E4.7: rodada de grupo com o sorteio desligado (padrão do "Do zero"): **recomendação: "Montar times" à mão**; até a resposta, só um aviso, e esses grupos não chegam à quadra.
73. E4.7: líbero no início da partida: **recomendação e padrão: fica para a tela 22 (E4.8).**
- **Respostas do Gabriel (17/11):** 69, 70, 71 e 73: valem as recomendações (não recusar, com o risco aceito; uma quadra por rodada; texto no compartilhar; líbero na tela 22). 72: **opção 1, "Montar times" à mão** quando o sorteio do grupo está desligado; vira a Parte 3 da E4.7.

## 17/11/2026: alerta alto no `picomatch` (GHSA-fc5q-39xc-vjpf)
- **Pergunta:** ReDoS no `picomatch` <=4.0.7, sem versão corrigida, só pelas ferramentas de build e teste (Metro, Jest, mapa de arquivos do Expo; não entra no app). O portão `pnpm audit --audit-level high` reprovava todos os PRs. **Resposta do Gabriel (17/11):** exceção até 31/12/2026, como a do `zod` (ADR 0007), em `scripts/npm-audit-exceptions.json`; sai assim que houver versão corrigida.

## 17/11/2026: E3.8 (Placar assume a quadra), perguntas 74 e 75 (padrões adotados)
Detalhes em `docs/estado/tarefas/E3.8.md`. Nenhuma trava a Parte 1. Os ADRs ficam assim: 0062 para a E5.3a (limite de requisições) e 0063 para a E3.8.
74. Quem desfaz pontos marcados antes da troca (lista 3.1, item 6): (1) o Placar que assumiu só desfaz o que entrou depois, e Admin e Co-admin desfazem tudo; (2) só o Admin; (3) sem restrição. **Recomendação e padrão: 1** (um pouco mais aberta que "só o Admin", da revisão do M2). Precisa da resposta antes do merge da E3.8 Parte 2.
75. "Só olhar" da tela 09a sem placar ao vivo no piloto (vale para a E4.11): (1) mostra o último placar que o servidor recebeu, atualizado ao abrir; (2) só fecha a confirmação. **Recomendação e padrão: 1.**
- **Respostas do Gabriel (17/11):** 74: **(3) sem restrição**: quem está com a quadra desfaz qualquer ponto, de antes ou de depois da troca (contra a recomendação e a revisão do M2; entra como risco aceito pelo Gabriel em `modelo-de-ameacas.md`, lista 3.1 item 6, na E3.8; a capacidade `RevertCourtHistory` do plano deixa de existir). 75: **tirar o botão "Só olhar"** da tela 09a (vale para a E4.11).

## 17/11/2026: planos da E4.8, E4.10 e E4.11, perguntas 76 a 85 (padrões adotados; nenhuma trava a Parte 1 de nenhuma delas)
Detalhes em `docs/estado/tarefas/E4.8.md`, `E4.10.md` e `E4.11.md`. ADRs: 0065 (E4.8), 0066 (E4.10), 0067 (E4.11).
76. E4.8: de onde vem o líbero no início da partida (resposta 73 esbarra no motor: ele precisa entrar no `MatchStarted`): (1) uma reserva da fila, escolhida na 22 do pré-jogo; (2) o sorteio já separa um líbero; (3) sem líbero no piloto. **Recomendação e padrão: 1.** Precisa da resposta antes do merge da E4.8 Parte 1.
77. E4.8: o que é "fora de ordem" na 22: (1) a posição principal do jogador não bate com a função da vaga, e "Corrigir" reorganiza sem mexer no levantador nem na rotação, mais o botão "Tornar levantador"; (2) a ordem mudou desde o início; (3) tirar o aviso. **Recomendação e padrão: 1.**
78. E4.8 e E4.10: as telas 22 a 25 foram desenhadas em retrato e a quadra é sempre paisagem (ADR 0052): (1) paisagem em duas colunas; (2) retrato só nessas telas. **Recomendação e padrão: 1.**
79. E4.10: a 23a oferece gente da fila, mas o motor só troca com o banco, que começa vazio no piloto: (1) só o banco, item desligado no piloto; (2) tarefa nova para entrar da fila (motor e C#). **Padrão: 1; recomendação do analista: 2 depois do piloto.**
80. E4.10: "Encerrar rodada" não tem regra escrita: (1) esconder agora e criar a rota na E4.12; (2) implementar já. **Recomendação e padrão: 1.**
81. E4.10: quem saca na partida seguinte da fila: (1) sorteio automático ao confirmar, "Trocar sacador" no 0–0 corrige; (2) perguntar sempre. **Recomendação e padrão: 1.**
82. E4.11: como fechar a 09a sem o "Só olhar" (resposta 75): **recomendação e padrão: botão "Voltar".**
83. E4.11: texto da 09b, já que "Agora você só olha" não vale sem placar ao vivo: **recomendação e padrão: "Este celular parou de marcar".**
84. E4.11: "Sair" com pontos ainda não enviados: **recomendação e padrão: aviso com "Sair mesmo assim".**
85. E4.11: o servidor para de aceitar os pontos (recusa definitiva): **recomendação e padrão: a quadra continua marcando no celular e mostra um aviso na faixa do meio.**
- Interpretação do orquestrador da resposta 7, sem pergunta: "pontos" no desempate do "Encerrar partida" são os do set em andamento (E4.10).
- **Respostas do Gabriel (17/11): "ok recomendações"** para 76 a 85: 76 (1) reserva da fila escolhida na 22; 77 (1) posição × função, com "Corrigir" e "Tornar levantador"; 78 (1) paisagem em duas colunas; 79 (1) só o banco no piloto e tarefa nova depois para entrar da fila (vai para `docs/ideias.md`); 80 (1) esconder "Encerrar rodada" e criar na E4.12; 81 (1) sorteio automático de quem saca; 82 "Voltar"; 83 "Este celular parou de marcar"; 84 aviso com "Sair mesmo assim"; 85 a quadra continua marcando com aviso na faixa do meio.

## 18/11/2026: E5.1 (deploy no Railway e no Neon), perguntas 86 a 91 e acessos
Detalhes em `docs/estado/tarefas/E5.1.md`, seções 5 ("O que o Gabriel precisa fazer") e 6. ADR 0068. **A E5.1 só começa com as contas criadas pelo Gabriel e estas respostas.** Gasto novo: Railway Hobby, US$ 5/mês (provável US$ 5 a 10 com dois ambientes), com limite de uso de US$ 10; Neon Free, US$ 0. O primeiro deploy em produção precisa do ok explícito do Gabriel na hora.
86. Banco de teste: (1) dois projetos no Neon, `sacou-test` e `sacou-prod`; (2) um projeto com branch `test` copiada da produção (copia dados pessoais). **Recomendação: 1.**
87. De onde a produção faz deploy: (1) teste e produção da `main`; (2) produção de uma branch `production` avançada depois do roteiro no teste; (3) botão do Railway. **Recomendação: 1 até o piloto, 2 antes do primeiro jogador real.**
88. Região: (1) Railway e Neon na Virgínia (EUA); (2) Railway na Virgínia e Neon em São Paulo (~120 ms por consulta). **Recomendação: 1.**
89. Domínio próprio (ex.: `api.sacou.com.br`, ~R$ 40/ano): (1) agora; (2) antes dos builds de loja (E5.4); (3) depois do piloto. **Recomendação: 2.**
90. Ambiente de teste: (1) ligado o tempo todo; (2) "App Sleeping" (dorme sem uso). **Recomendação: 2.**
91. Dados pessoais nos EUA (LGPD art. 33) com a 88 na opção 1. **Recomendação:** aceitar no piloto, registrar em `dados-pessoais.md` e citar na política de privacidade (E6.1).

## 18/11/2026: bateria do testador
- **Pergunta:** com o disco HD, a bateria completa leva de 30 a 50 min por testador. O testador pode rodar só os testes da pasta tocada, os novos e as sabotagens, e deixar a bateria completa para a CI? **Resposta do Gabriel (18/11): sim.** Regra 6 da economia de tokens do `CLAUDE.md` atualizada.

## 18/11/2026: hospedagem da API (E5.1)
- **Pergunta:** o Railway custa US$ 5 a 10/mês depois do teste. Opções grátis: (1) Google Cloud Run, grátis na faixa de uso do piloto, com cartão na conta de cobrança e alerta de orçamento; (2) Render free, sem cartão, dorme depois de 15 min (30 a 60 s na primeira chamada); (3) seguir no Railway. **Recomendação: 1.** **Resposta do Gabriel (18/11): 1, Cloud Run** no lugar do Railway. O Neon continua (`sacou-prod` e `sacou-test` criados em 18/11, AWS US East 1, Postgres 18, banco `sacou`, plano Free). O plano da E5.1 e o ADR 0068 serão refeitos para o Cloud Run; as perguntas 86 e 88 ficaram com as recomendações (dois projetos, Virgínia).
- **Respostas do Gabriel (18/11) às perguntas do plano novo da E5.1:** 87 mesma imagem com aprovação no ambiente `production`; 89 sem domínio agora, EAS Update na E5.4 para poder trocar o endereço da API pelo ar e domínio próprio quando a E3.12 for aos jogadores; 90 escala a zero; 91 aceitar os dados nos EUA no piloto; 92 projeto novo `sacou-api` (criado); 93 um projeto com dois serviços; 94 teto de US$ 1 (R$ 5, conta em reais); 95 trocar "Railway" por "Secret Manager" no `CLAUDE.md` no PR da E5.1.

## 21/11/2026: fluxo rodada → partidas (R97, teste no celular)
- **Pergunta:** a partida esquecida aberta no celular trava partidas novas, o app sempre reabre na quadra antiga e o grupo só mostra a próxima rodada. Plano em `docs/estado/tarefas/R97.md`.
- **Respostas do Gabriel (21/11):** P1 (partida esquecida de rodada encerrada) = folha "Encerrar a antiga e começar esta?"; P2 (retomada) = não retomar sozinho depois do fim da rodada, com a barra "EM QUADRA" no Início; P3 (várias rodadas futuras) = tela nova com a lista de rodadas do grupo. Link da rodada: fixar no deploy do teste o host autorizado no Firebase (`...804880427435.us-east4.run.app`), PR #203.

## 22/11/2026: tela de rodadas do grupo (R97 Parte 2)
- **P4 · Histórico em "Recentes".** Hoje `GET /rounds` devolve só as rodadas a partir de agora − 30 h, então "Recentes" mostra cerca de 24 h depois do fim. Opções: (1) deixar assim no piloto; (2) `?pastDays=1..30` em `GET /rounds` com teto de 60 itens (~150 linhas de C#, PR separado). **Recomendação: 1.** Aberta.
- **Nota:** com P3 = tela de rodadas, o cartão da aba Grupos passa a abrir a lista; a 06 fica a dois toques ali (no Início continua a um). ADR 0075.

## 22/11/2026: defeitos do percurso (R98)
- **Respostas do Gabriel (22/11):** permissão de notificação = pedir depois do primeiro VOU ou da primeira rodada criada, com uma frase antes do pedido do sistema; Início = rodadas dos **próximos 7 dias** (sem corte de semana); Parte 4 (criar o grupo numa chamada só) = **incluir agora**. rótulo "Avulso" **mantido** (o app já distingue: "Sem conta" para convidado sem conta; "Mensalista" ou "Avulso" para quem tem conta).

## 24/11/2026: M6, perguntas 188 a 212 (padrões adotados; nenhuma trava o código)
Opções completas nos planos. Todas seguem o padrão até a resposta do Gabriel. As que dependem de conta ou gasto travam só o aceite da tarefa, não o código.
- **E5.3b** ([plano](tarefas/E5.3b.md), seção de decisões): **188** manter o teto de 20.000 eventos e 8 MiB por stream, agora com snapshot (padrão: manter). **189** quando o teto de 20 reconstruções por leitura corta, `/v1/me/stats` omite as rodadas restantes e completa nas leituras seguintes (padrão).
- **E5.3** ([plano](tarefas/E5.3.md)): **193** backup no Cloud Storage com Cloud Run Job e Scheduler, em vez do R2 de `decisoes.md` (padrão, R$ 0). **194** papel só de leitura no Neon e segredos `sacou-backup-database-url-*`, que o Gabriel cria (padrão). **195** retenção de 30 dias (padrão). **196** texto e link da tela "Atualize o Sacou", que não está no design (padrão: o da seção D5 do plano). **197** primeira feature flag: `MvpVote` (padrão).
- **E6.1** ([plano](tarefas/E6.1.md), seção 6): **198** controlador na política: "Gabriel, pessoa física", só o primeiro nome (padrão). **199** canal do encarregado: e-mail novo e gratuito, criado pelo Gabriel (recomendação; conta nova). **200** prazos de retenção propostos (padrão). **201** bases legais: execução de contrato e legítimo interesse, sem consentimento (padrão). **202** idade mínima de 18 anos (padrão). **203** o rascunho vai aos jogadores do piloto antes da revisão jurídica? Recomendação: não; por enquanto, publicado só no ambiente de teste.
- **E5.2** ([plano](tarefas/E5.2.md), renumeradas de 203–207 por choque com a E6.1): **208** região do Sentry: US (padrão). **209** sem identificar quem teve o erro (padrão). **210** só erros, sem tracing (padrão). **211** dois projetos, ambiente como tag (padrão). **212** aceite só no teste, sem rota de erro em produção (padrão).

## 23/11/2026: R100 (times na tela do jogador), perguntas 179 a 182 (padrões adotados; nenhuma trava o começo)
Opções completas na seção 7 de [`docs/estado/tarefas/R100.md`](tarefas/R100.md). O Gabriel aceitou o bloco "Times" (achado 6 da análise do percurso); estas são as decisões que a tela 26 não desenha.
179. Onde aparecem os times: (1) na 26 e na 06, para todos os membros do grupo, inclusive quem não vai; a página web `/r/…` e o cartão do Início ficam sem times no piloto; (2) também na página web; (3) só para quem confirmou. **Recomendação e padrão: 1.**
180. A lista muda depois de publicados os times: (1) o bloco mostra os times gravados, quem saiu aparece com "saiu", quem confirmou depois lê "Você confirmou depois dos times. Fale com quem organiza." e o admin vê na 06 "A lista mudou depois dos times. Sorteie de novo."; (2) o servidor apaga os times e o bloco some até o novo sorteio; (3) nada muda e ninguém é avisado. **Recomendação e padrão: 1.**
181. Rodada encerrada: (1) o bloco continua, só leitura; (2) o bloco some e o resumo conta o resto. **Recomendação e padrão: 1** (explica as cores do resumo).
182. Falha ao gravar os times (sem rede no "Montar times" ou erro do servidor): (1) o fluxo segue e a 07 avisa "Os times não chegaram ao app dos jogadores. Eles recebem pelo WhatsApp."; (2) esperar a gravação e perguntar "Seguir sem publicar?"; (3) guardar no aparelho e mandar quando a rede voltar. **Recomendação e padrão: 1** no piloto.

## 23/11/2026: R101 (clareza do fluxo), perguntas 183 a 187 (padrões adotados; nenhuma trava a P1 nem a P2)
Detalhes em `docs/estado/tarefas/R101.md`, seção 5.
183. Janela dos avulsos num grupo sem mensalista: hoje vale e, antes dela, ninguém confirma, porque todo membro é avulso. (1) manter a regra e só explicar ("A lista abre na terça, 24/11, às 20h, 24 h antes da rodada."); (2) o servidor ignora a janela enquanto o grupo não tiver mensalista ativo, e a palavra "avulso" some da tela 26 nesse caso (parte própria, ~250 linhas). **Recomendação: 2. Padrão adotado até a resposta: 1.** **Resposta do Gabriel (23/11): 2** (o servidor ignora a janela sem mensalista ativo; a P3 da R101 entra).
184. Onde o admin pega de novo o link de uma rodada publicada: (1) botão "Mandar no WhatsApp" na tela 06 **e** a linha "Confirma aqui: <link>" no fim do "Copiar lista"; (2) só o botão; (3) só o link no "Copiar lista". Em todos, só Admin e Co-admin e só antes do início. **Recomendação e padrão adotado: 1.**
185. "Não vou mais" com confirmação também na página web `/r`: (1) sim, app e web iguais; (2) só no app. **Recomendação e padrão adotado: 1.**
186. Texto do "Mandar pro grupo" do resumo com a votação aberta: (1) "Na frente pelo placar: Leo (+7 de saldo). A galera decide o MVP até amanhã, 12h44."; (2) manter "MVP do dia: Leo". **Recomendação e padrão adotado: 1** (o texto do WhatsApp fica, e o provisório viraria definitivo no grupo).
187. Na tela 11 (fim de partida), "Encerrar rodada" desce para baixo de "Voltar ao início", longe do botão principal (desvio de `FimPartida.dc.html`): (1) sim; (2) manter entre os dois, agora com confirmação. **Recomendação e padrão adotado: 1.**

## 24/11/2026: E5.3 Parte 2 (feature flags e versão mínima), perguntas 196 e 197 (padrões adotados)
Detalhes no ADR 0084 e em `docs/estado/tarefas/E5.3.md`.
196. **Tela "Atualize o Sacou"** (não está no design): tela cheia sem saída, "Esta versão não funciona mais. Baixe a nova para continuar.", botão "Baixar a versão nova" com o link da loja da plataforma vindo da API; sem link, sem botão e o texto manda falar com quem organiza o grupo. **Padrão adotado: assim.** Em aberto: qual link usar no piloto (página do teste interno da Play Store e do TestFlight, da E5.4); até lá `UpdateUrl` fica vazio.
197. **Primeira feature flag:** `MvpVote` (E3.18), ligada nos dois ambientes. **Padrão adotado: só ela.** Outra função que você queira poder desligar entra com uma linha no catálogo e uma no app.

## 25/11/2026: E6.2 (LGPD e exigências da Play), perguntas 219 a 227 (aprovadas com as recomendações)
Detalhes em `.specs/features/E6.2/plan.md`. **Resposta do Gabriel (25/11): "Aprovo com as recomendações"** — todas seguem a recomendação.
219. A nota do admin entra no direito de acesso do titular? **Recomendação:** fora do app; responder pelo canal do encarregado, com o advogado.
220. Exclusão de conta pela web (exigida pela Play no teste fechado): (1) página estática com o passo a passo e o e-mail (~150 linhas); (2) página com login (~700 linhas). **Recomendação: 1.**
221. Denúncia de conteúdo (apelido, nome do grupo, local, convidado): **Recomendação:** "Denunciar" no app antes do teste fechado; no teste interno, só o canal do encarregado.
222. Prazo da marca de exclusão (reaplicar exclusões depois de restaurar backup). **Recomendação: 60 dias.**
223. Histórico do ex-jogador fica enquanto o grupo existir? **Recomendação: sim.**
224. Esconder os apelidos da página `/r` 7 dias depois da rodada? **Recomendação: sim.**
225. Apagar do aparelho os pontos pendentes de quem exclui a conta? **Recomendação: sim.**
226. Conta de teste e grupo de demonstração para o revisor da Play? **Recomendação: sim.**
227. Começar pelo teste fechado da Play (12 testadores por 14 dias)? **Recomendação: sim**, se houver 12 ou mais pessoas com Android. **Resposta do Gabriel (01/12): não, vai direto para a produção.**
## 25/11/2026: E6.3 (reexclusão depois de restaurar o backup), perguntas 228 a 231 (respondidas e aprovadas em 25/11)
Detalhes em `.specs/features/E6.3/plan.md`. Nenhuma trava a S1.
228. Forma do comando: (1) modo de comando no executável da API (`OperationCommands`), rodado no Cloud Shell pela imagem do ensaio; (2) rota no painel do operador; (3) script SQL. **Recomendação: 1.** **Resposta do Gabriel (25/11): 1.**
229. Origem das marcas se o banco atual se perder de vez: (1) o dump mais novo, com risco residual registrado; (2) cópia diária das marcas noutro lugar. **Recomendação: 1.** **Resposta do Gabriel (25/11): 1.**
230. Rodar o comando também no Restore do Neon, com a origem no ramo de antes da restauração? **Recomendação: sim** (falta confirmar no console que o Neon cria esse ramo). **Resposta do Gabriel (25/11): não, só depois de restaurar o backup diário.**
231. Grupo que fica sem Admin porque a restauração desfez a passagem de admin: reexcluir assim mesmo, contar no resumo, e o Gabriel promove à mão se o grupo pedir. **Recomendação: assim** (promover sozinho contraria `grupos.md`; manter a conta viola a LGPD). **Resposta do Gabriel (25/11): promover o membro ativo mais antigo a Admin** (regra nova de domínio, contra a recomendação).

## 25/11/2026: E6.5 a E6.8, perguntas 232 a 241 (respondidas e aprovadas: "Aprovo os quatro")
Detalhes nos `plan.md` de `.specs/features/E6.5` a `E6.8`.
232. (E6.6) Onde fica "Denunciar": (1) no "⋯" de todo outro membro (folha 19c) e "Denunciar grupo" nos ajustes (tela 18); (2) só no membro; (3) menu novo. **Resposta do Gabriel: 1**, depois de perguntar por que denunciar sem chat (apelido, nome do grupo, local e convidado são texto de usuário visto por outros; política de UGC da Play). Decisão: "fazer o mínimo agora".
233. (E6.6) Motivos: **4 motivos fechados, sem texto livre** (resposta do Gabriel).
234. (E6.6) Aviso ao Gabriel: **e-mail de alerta do Cloud Logging (grátis), leitura pelo SQL no Neon, resposta em até 7 dias, denúncia guardada 180 dias** (resposta do Gabriel).
235. (E6.5) Rótulo do painel: **"Contas excluídas (60 dias)"** (resposta do Gabriel).
238. (E6.7) No lugar da lista: **"A lista de quem foi sai da página 7 dias depois da rodada."** (resposta do Gabriel).
240. (E6.8) Conta apagada em outro aparelho: **não apagar nesse caso**; risco aceito no ADR 0067 (resposta do Gabriel).
241. (E6.8) Aviso de pontos na tela 30b: **não avisar** (resposta do Gabriel).

## 26/11/2026: conta da Play Console, perguntas 242 a 244 (respondidas pelo Gabriel)
242. Tipo da conta da Play Console: **pessoal** (resposta do Gabriel). Vale o teste fechado com 12 testadores por 14 dias seguidos antes de pedir a produção.
243. Situação da conta: **verificada, app `com.sacou.app` ainda não criado no Console** (resposta do Gabriel).
244. Envio dos builds: **sempre à mão pelo Console** (resposta do Gabriel). O EAS gera o AAB; sem EAS Submit e sem conta de serviço do Google.

## 26/11/2026: E5.4 (builds da Play), perguntas 245 a 247 (respondidas; plano aprovado: "Aprovo as duas fatias")
245. Para qual API aponta o AAB do teste interno: **esperar o deploy de produção** (resposta do Gabriel, contra a recomendação de apontar para o teste). O AAB só vai para a Play depois do primeiro deploy de produção, que segue sendo aprovação dele.
246. Assinatura: **Play App Signing (chave do app do Google) e chave de upload no EAS, com cópia baixada pelo Gabriel** (resposta do Gabriel).
247. Lista do teste interno: **só o Gabriel** (resposta do Gabriel).

## 26/11/2026: E6.4 (página de exclusão de conta), perguntas 250 a 254, e o deploy de produção (respondidas; plano aprovado: "Aprovo com as recomendações")
248. Primeiro deploy de produção: **logo depois da E5.4 S1** (resposta do Gabriel). O orquestrador prepara o roteiro; o Gabriel roda os comandos de produção. Antes, o e-mail do encarregado (199), porque a E6.4 faz a produção recusar subir sem ele.
250. Sem o e-mail: página no ar no teste com o aviso; a produção recusa subir sem o valor (recomendação aprovada).
251. Só vale o pedido enviado do e-mail da conta (recomendação aprovada).
252. Atendimento em 15 dias e guarda do pedido e da resposta por 5 anos, a conferir com o advogado (recomendação aprovada).
253. **Tarefa nova E6.9**: comando `delete-account --uid` no executável da API, com a promoção do membro mais antigo (resposta do Gabriel). Bloqueia o teste fechado, não o interno.
254. Corrigir o M6-B1 (`/R/` e `/C/` sem CSP) no mesmo PR da S1 da E6.4 (recomendação aprovada).
199 (resposta, 26/11/2026). Canal do encarregado: **e-mail novo e dedicado, `sacouapp.contato@gmail.com`, criado pelo Gabriel** (recomendação seguida; ele chegou a pensar no e-mail pessoal e trocou). É endereço público de contato, não segredo. Fonte única: `SACOU_DATA_PROTECTION_EMAIL` no environment `production`, cadastrado pelo Gabriel; a política de privacidade passa a ler o mesmo valor da configuração, como `/excluir-conta`, em vez do texto fixo "a definir".

255 a 257 (resposta, 27/11/2026, E5.2b, Gabriel: "aprovo", sobre as recomendações apresentadas). 255: incluir `auth.detail` só com o trecho entre colchetes da mensagem do Firebase, pelo padrão fechado do critério 13. 256: reportar `provider-unavailable` quando vem de erro do SDK. 257: a entrega chega ao celular por EAS Update no canal `production`, publicado pelo Gabriel, com o mapa de fontes no mesmo passo.

## 29/11/2026: E6.10 (excluir grupo), perguntas 258 a 263 (respondidas; plano aprovado: "aprovo com as recomendações"; plano em `.specs/features/E6.10/plan.md`)
Já respondido no chat (29/11): só o Admin exclui; o grupo "some do app" (exclusão lógica, restaurável pelo suporte, convidados com o nome apagado, partidas contando na cartinha); confirmação digitando o nome do grupo.
258. Excluir com rodada aberta ou quadra ao vivo. **Recomendação: não bloquear**; rodada e quadra somem com o grupo e voltam na restauração.
259. Prazo do grupo excluído antes do expurgo. **Recomendação: 60 dias**, expurgo numa tarefa nova.
260. Quando o nome "confere". **Recomendação: ignorar espaços nas pontas e maiúsculas/minúsculas**; acentos e emojis precisam estar.
261. Exigir login recente. **Recomendação: não exigir** (o grupo pode ser restaurado).
262. Como o suporte restaura. **Recomendação: SQL documentado** no piloto, sem comando `restore-group`.
263. Grupo excluído na cartinha. **Recomendação: igual a um grupo de que a pessoa saiu**, sem nome, contando nos totais.

Implementado: 258, 260 e 261 na Parte 1 (#279); 259 vira a E6.11 (expurgo em 60 dias, `progresso.md`); 262 é `docs/operacao/restaurar-grupo.md`, testado em `GroupRestorationTests`; 263 na Parte 2 (cartinha e exportação sem o nome, ADR 0089, D6).

## 29/11/2026: revisão do fluxo de grupo (E6.12)
264. Tipo de quem entra pelo convite do grupo (hoje sempre avulso). **Resposta do Gabriel: o admin escolhe no convite** (mensalista ou avulso; cada link carrega o tipo). O link da rodada (`/r`) segue avulso.
265 a 284 (resposta, 29/11/2026, E6.12, Gabriel: "aprovo com as recomendações"). Valem as recomendações finais de `.specs/features/E6.12/plan.md`: atalhos da tela do grupo para todos e "Convidar" só para quem organiza (265); Membros em lista única por seções, "No grupo" sem mensalistas, estado "Só você" (266); convite começa em Mensalista se o grupo tem mensalistas (267); prévia do `/c` mostra o tipo (268); membro ativo não muda de tipo (269); quem volta entra com o tipo do convite, como Jogador (270); nada automático para os avulsos antigos (271); depois de criar, tela do grupo com o cartão "Grupo criado", muda a resposta 48 (272); "Sua presença" na 06 do admin (273); glossário com "sem conta no app" (274, 281); Ajustes do grupo com Como jogamos, nome e sair (275, 284); excluir e denunciar em Ajustes (276); "nota do sorteio", verbo "conferir" (277); nota some com o sorteio desligado (278); nota na tela do grupo e no sorteio (279); tipo no QR, no botão e na mensagem (280); selo só em Admin, Co-admin, Placar e Sem conta (282); "+ Pôr alguém na lista" (283).

## 30/11/2026: tutorial interativo no app (E6.13)
Pedido do Gabriel: "seria possível fazer um tutorial interativo no app? não apenas as listagens dos passos, mas aparecendo popups nos botões com explicações do que fazem." Resposta: "pode seguir as recomendações".
285. Quando entra: **antes do piloto, logo depois da E6.9** (recomendação aprovada).
286. Quais percursos: **só o do admin primeiro** (criar grupo, convidar, nova rodada, sortear, quadra); jogador e quadra depois (recomendação aprovada).
287. Como aparece: **sozinho na primeira vez que a pessoa chega à tela, com "Pular" sempre visível**; "Ver o tutorial de novo" na aba Eu (recomendação aprovada). Componente próprio (destaque do botão e balão), sem biblioteca, só JS (vai por EAS Update).
288 a 290 (30/11/2026, E6.13): seguindo as recomendações do plano por autorização prévia do Gabriel ("ok, pode seguir com as recomendações", dita antes de o plano existir); **a confirmar quando ele ler**. 288: quem já tem grupo na primeira abertura depois do update não vê o tutorial sozinho, só por "Ver o tutorial de novo". 289: "Ver o tutorial de novo" na seção "Mais" da tela 30. 290: o passo 5 fica na 07, citando o "Começar partida". Detalhes em `.specs/features/E6.13/plan.md`.
291 a 293 (30/11/2026, E6.9): seguindo as recomendações do plano por autorização prévia do Gabriel ("ok, pode seguir com as recomendações"); **a confirmar quando ele ler**. 291: domínio sem DMARC aceito com SPF e DKIM `pass` alinhados ao remetente, no pedido e na resposta. 292: lembrete no 7º dia, encerra sem apagar no 14º. 293: frase nova em `/excluir-conta` avisando da confirmação por e-mail. Também a confirmar: "nenhum jogador real antes da E6.9" vale até o ensaio do critério 23 anotado no diário. Detalhes em `.specs/features/E6.9/plan.md`.

## 01/12/2026: R102 (8 ajustes de interface) e R103 (assumir a quadra), perguntas 294 a 304 (respondidas: "pode seguir, aprovo com as recomendações"; 297 = tela do grupo, vista no celular; 301 em parte em `.specs/features/R103/findings.md`; planos em `.specs/features/R102/plan.md` e `.specs/features/R103/plan.md`)

R102 (recomendação do analista entre parênteses):
294. (bloqueia S8) Posições do jogador selecionado no lugar da dica da escalação (recomendação: "Ana joga de central; também ponteiro e oposto.").
295. (bloqueia S7) Motivo do "fora de ordem" (recomendação: manter o título e uma linha por jogador, "Ana joga de central, mas está no lugar de ponteiro.", para 1, 2 e 3 ou mais).
296. Botão "Escalação" do pré-jogo (recomendação: variante `outline`).
297. (bloqueia S3) Em qual lista apareceu a rodada encerrada sem etiqueta (recomendação: corrigir a tela do grupo; se foi o Início, item à parte).
298. "Do zero" na criação de grupo (recomendação: (b) só subir o cartão "Do zero" para antes dos modelos).
299. Aplicar a correção da troca lenta também a Mensalista/Avulso (recomendação: sim).
300. Cabeçalho do grupo (recomendação: "Você é admin" ao lado do Voltar e o nome embaixo, como na tela da rodada).

R103:
301. (bloqueia a fase 2) O que o Gabriel viu exatamente: aparelho, papel, mensagem, ambiente e versão.
302. (bloqueia S2) Por onde o Placar entra na quadra (recomendação: "Abrir quadra" na tela 26 quando o servidor tem a quadra da rodada; difere de `RodadaJogador.dc.html`).
303. O aparelho A descobre a troca sozinho, lendo o resumo a cada 15 s com a quadra aberta (recomendação: sim).
304. Entrada pela 06 depois do horário de fim enquanto houver partida aberta (recomendação: sim).
305. (R103) Pré-jogo com o resumo do servidor falhando e sem quadra local: **opção 2**, mostrar o motivo e oferecer "Começar mesmo assim" (exceto 403). Resposta do Gabriel em 01/12/2026: "opção 2".


## 01/12/2026: R105 (estatísticas do jogador), perguntas 306 a 319 (respondidas: "Aprovo com as recomendações")

Plano em `.specs/features/R105/plan.md` (recomendação do analista entre parênteses). Nenhuma trava a S1; 306, 308 e 309 travam a S5; 314 a 317 travam a S6.

306. (bloqueia S5) Cobertura mínima do "De quem foi?" para afirmar um ponto forte por tipo: 70%, 50% ou 90% dos pontos do time com o jogador em quadra marcados, no jogador e no grupo (recomendação: 70%, sempre mostrando a cobertura na tela da partida). **Sem efeito: a S5 foi cancelada pelo Gabriel em 02/12/2026.**
307. Estatísticas novas grátis ou Pro: tudo grátis no piloto; histórico grátis e pontos fortes no Pro; tudo Pro (recomendação: tudo grátis no piloto).
308. (bloqueia S5) Amostra mínima: a do critério 30 (10 partidas, 30 saques, 6 partidas com o parceiro, 10 em quadra, 5 rodadas, 5 pontos do tipo), metade ou o dobro (recomendação: a do critério 30). **Sem efeito: a S5 foi cancelada pelo Gabriel em 02/12/2026.**
309. (bloqueia S5) Referência do ponto forte: tipos, saque e saldo contra a média agregada do grupo e parceria contra o próprio aproveitamento; tudo contra o próprio; tudo contra o grupo (recomendação: a primeira). **Sem efeito: a S5 foi cancelada pelo Gabriel em 02/12/2026.**
310. Na tela "Partida", números por pessoa: só times e "Você nesta partida"; saldo e tipos de cada um; tudo de todos (recomendação: só times e "Você").
311. Partidas de grupo que a pessoa saiu: aparecem como "Grupo que você saiu", sem abrir; não aparecem (recomendação: aparecem).
312. Partidas na aba Eu antes do "Ver todas": 10, 5 ou só da última rodada (recomendação: 10).
313. Mostrar "pontos a melhorar": não; sim (recomendação: não).
314. (bloqueia S6; diferença da tela 18) Ajuste "Todo ponto precisa de autor" abaixo de "Pontos individuais", padrão desligado, só visível com ele ligado, Pro como ele; ou padrão ligado; ou seletor único desligado / opcional / obrigatório (recomendação: o primeiro).
315. (bloqueia S6) "Outro" conta como resposta no modo obrigatório: sim, com autor; não (recomendação: sim).
316. (bloqueia S6; diferença da tela 31) Folha obrigatória sem "Pular", com "Desfazer ponto" e os avisos "Escolha o tipo do ponto e quem fez. Neste grupo, todo ponto precisa ser marcado." e "Falta escolher quem fez o ponto."; ou sem "Desfazer ponto"; ou outro texto (recomendação: o primeiro).
317. (bloqueia S6) Mudar o ajuste no meio de uma partida vale da próxima partida ou do próximo ponto (recomendação: da próxima partida).
318. Pendentes do fim do set (25) também obrigatórios: não; sim (recomendação: não).
319. Subir a versão mínima do app junto da S6: não; sim (recomendação: não, o EAS Update já atualiza).

Nota do orquestrador (01/12, S1): a chave do cache do histórico no app ficou `["me","matches"]` sem o ano, como a de `myStats` (o plano aprovado dizia com ano). Só muda o app e volta fácil; registrado no Landing do plano.

## 02/12/2026 · R107 (círculos sobrepostos na quadra) e R108 (revisão do layout com as skills de Emil Kowalski)

320. (R107) Afastar só o desenho dos círculos do mesmo time que se cobrem (metade cada um, mantendo frente/trás e esquerda/direita, e o desenho passando no `validateOverlap`), revendo a regra do ADR 0052 "o círculo nunca é afastado": aprova (recomendação); não aprova. **Resposta do Gabriel (02/12): "sim", depois da análise de impacto (deitado: máximo 1 m, nenhuma rotação errada).**
321. (R108 Q1) Adotar Reanimated 4 e gesture-handler (dependência nativa, AAB novo): não agora (recomendação); sim. **Aprovada com a recomendação (Gabriel, 02/12: "321 a 326 aprovo com as recomendações").**
322. (R108 Q2) Vibração no passo dos steppers e controles segmentados: sim, só ali (recomendação); não. **Aprovada com a recomendação (Gabriel, 02/12: "321 a 326 aprovo com as recomendações").**
323. (R108 Q3) Aparência de toque (escala 0,97/0,98, fundo nas linhas), que o canvas não desenha: sim (recomendação); não. **Aprovada com a recomendação (Gabriel, 02/12: "321 a 326 aprovo com as recomendações").**
324. (R108 Q4) Piso de fonte de 11 dp em telas estreitas (ADR que muda `frontend.md` §2): sim (recomendação); não. **Aprovada com a recomendação (Gabriel, 02/12: "321 a 326 aprovo com as recomendações").**
325. (R108 Q5) Animar a entrada do cartão do MVP: sim, prioridade baixa (recomendação); não. **Aprovada com a recomendação (Gabriel, 02/12: "321 a 326 aprovo com as recomendações").**
326. (R108 Q6) Linha fina acima do rodapé fixo quando há conteúdo por baixo: sim (recomendação); não. **Aprovada com a recomendação (Gabriel, 02/12: "321 a 326 aprovo com as recomendações").**

## 02/12/2026 · R109 (bloco "Estatísticas" nos ajustes do grupo)

Pedido do Gabriel: "acho que ta muito escondido, marcar estatisticas é algo importante na minha visão tinha que ter destaque, tambem deve ter uma breve explicação". Plano em `.specs/features/R109/plan.md`.

327. (R109 Q1, bloqueia) Onde fica: bloco próprio "Estatísticas" abaixo de "Jogo" (recomendação); dentro do MVP só com explicação; no topo. **Aprovada com a recomendação (Gabriel, 02/12: "segue").**
328. (R109 Q2) Textos: título "Estatísticas", legenda "quem fez cada ponto", explicação "Depois de cada ponto, o placar pergunta quem fez e como. Assim cada um vê de onde vieram seus pontos." (recomendação); ou título "Marcar quem fez cada ponto" sem legenda. **Aprovada com a recomendação (Gabriel, 02/12: "segue").**
329. (R109 Q3) Selo Pro: sem selo no piloto (recomendação); manter. **Aprovada com a recomendação (Gabriel, 02/12: "segue").**
330. (R109 Q4) Atalho em outro lugar: nenhum agora (recomendação); card ao criar grupo do zero; aviso na primeira rodada. **Aprovada com a recomendação (Gabriel, 02/12: "segue").**
331. (R109 Q5) Ligar a marcação por padrão nos modelos prontos. **Resposta do Gabriel (02/12): "pode ligar a marcação de estatisticas em todos os grupos pre prontos"** (opcional, nos 4 modelos prontos; "do zero" desligado; só grupos novos).
332. (R107, PR #338) Afastamento máximo do desenho: até 1,5 m para caber nomes e selos; manter 1 m (recomendação: 1,5 m). **Resposta do Gabriel (02/12): "manter o limite de 1m".**
