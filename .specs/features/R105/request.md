# R105 · Estatísticas do jogador

## Pedido do Gabriel (01/12/2026, literal)

> estou analisando o app, e parece que nao tem quase nada sobre as estatisticas do jogador, acho que é muito interessante o jogador poder ver suas estatisticas detalhades por jogo e por total, apontar pontos fortes

## Esclarecimentos (01/12/2026)

1. O orquestrador perguntou se era a seção "Estatísticas" da aba **Eu** (embaixo da cartinha: 6 números partidas / vitórias / saldo / maior seq. / vezes MVP / rodadas, o rótulo "Todos os grupos · 2026" e a lista "Por grupo"). Resposta do Gabriel, literal:

> sim, é isso, pode seguir com a R105

2. Escopo recomendado pelo orquestrador e aceito pelo Gabriel: só o que os dados **já gravados** permitem; nenhuma captura nova na quadra.

3. Segundo esclarecimento do Gabriel, literal:

> eu quero ter os dados gerais da partida e também uma seção personalizada do jogador, com as estatísticas dele. Mostrando para ele os pontos fortes que ele tem.

Com isso, o plano tem duas partes: (1) uma tela com os dados gerais da partida (os dois times), aberta pelo histórico de partidas; (2) uma seção personalizada do jogador na aba Eu (por partida e no total, com "pontos fortes").

4. Correção do orquestrador: o "De quem foi?" já existe na quadra e no motor. Gabriel, literal:

> a gente já marca isso. Já existe isso no placar

O plano usa as atribuições (aces, ataques, bloqueios, erros do adversário, pontos sem atribuição) nos dados gerais da partida e nos pontos fortes, com cobertura mínima.

5. Requisito novo do Gabriel, literal:

> Quero colocar mais uma opção nas configurações do grupo. deve ser possível selecionar se o placar de estatísticas vai ser obrigatório ou não. Ao marcar o ponto, caso a opção esteja marcada, o usuário que estiver marcando é obrigado a selecionar quem fez o ponto. Se ele tentar fechar a modal, ela mostra um aviso falando que ele tem que selecionar de quem foi o ponto e o tipo de ponto correto.

O orquestrador pediu que vire fatia própria: ajuste herdado grupo → rodada (como os outros), mudado por Admin e Co-admin; ligado, o "De quem foi?" depois de cada ponto não fecha sem o tipo e (salvo "Erro do adversário", sem autor) o jogador; tentar fechar (toque fora, X, voltar do Android) mostra o aviso.

## Capturas

Nenhuma nova. Não há tela desenhada em `design/mvp/` para o histórico, a tela da partida e os pontos fortes; o plano propõe resultados (não layout) apoiados em `design/mvp/Perfil.dc.html` (14), `design/mvp/Resumo.dc.html` (12), `design/mvp/PontoIndividual.dc.html` (31) e `design/mvp/AjustesGrupo.dc.html` (18).
