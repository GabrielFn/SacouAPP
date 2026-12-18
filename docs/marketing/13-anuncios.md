# 13 · Teste de anúncio pago (Instagram)

Teste pequeno para saber se anúncio traz **organizador que cria grupo e joga a primeira rodada**, não só instalação. Orçamento **R$ 100 no total**, 7 dias, **Brasil inteiro**, 20 a 45 anos (decisão do Gabriel, 18/12/2026; a idade mínima do Sacou é 18 anos, pergunta 202). **Gasto é decisão do Gabriel** (`CLAUDE.md`, "Pare e pergunte"; `09-orcamento.md`, item 3).

Peças prontas em `design/anuncios/export/` (como regerar: `design/anuncios/README.md`). Todas feitas com as capturas do emulador e dados fictícios.

## Os 3 textos

Foco nos três diferenciais (pedido do Gabriel, 18/12/2026): **times equilibrados, rotação e estatísticas**. O texto principal mostra até 125 caracteres antes do "mais"; o título, até 40. Os três dizem "para Android" para não gastar com quem tem iPhone.

| # | Texto principal (caracteres) | Título (caracteres) | Peças |
|---|---|---|---|
| 1 · Equilíbrio | Time desequilibrado acaba com o racha. O Sacou sorteia times equilibrados em um toque, sem panelinha. Grátis, para Android. (123) | Times equilibrados em um toque (30) | `anuncio.mp4` com `capa.png` (Reels e Stories), `equilibrio-feed.png`, `equilibrio-stories.png` |
| 2 · Rotação | Placar com rotação: o Sacou mostra quem saca e onde cada um fica a cada saque. Grátis, para Android. (100) | Quem saca? O app mostra (23) | `rotacao-feed.png`, `rotacao-stories.png` |
| 3 · Estatísticas | Cada partida vira número: saldo, saques e pontos. Sua cartinha atualiza a cada rodada. Grátis, para Android. (108) | Seus números de cada racha (26) | `estatisticas-feed.png`, `estatisticas-stories.png` |

O vídeo passa pelos três diferenciais (sorteio, quadra com rotação, números da partida e cartinha); vai com o texto 1 porque o gancho dele é o time desequilibrado.

**Recomendação para um teste só:** turbinar o **vídeo** com o texto 1. Se der para montar no Gerenciador de Anúncios (passo B), pôr o vídeo e as 3 imagens no mesmo conjunto, cada uma com o seu texto, e deixar a Meta distribuir. Com R$ 100 a R$ 150, não dividir em vários conjuntos: o dinheiro não chega para comparar.

Ao turbinar pelo app do Instagram, o texto do anúncio é a **legenda do post** (o título não aparece). Então a legenda do Reels começa com o texto 1 e termina com `#volei #rachadevolei #voleiamador`.

## Link com origem marcada

```text
https://play.google.com/store/apps/details?id=com.sacou.app&referrer=utm_source%3Dmeta%26utm_medium%3Dpago%26utm_campaign%3Dteste1
```

- O valor de `referrer` vai **codificado** (`=` vira `%3D` e `&` vira `%26`). Sem codificar (`referrer=utm_source=instagram%26...`), parte dos leitores corta o valor no primeiro `=` e a campanha some do relatório.
- Origem e meio seguem a tabela de `10-metricas.md` (anúncio: `meta` e `pago`); `utm_campaign=teste1` separa este teste de um próximo. Nunca nome de pessoa no link.
- Antes de pagar: abrir o link num celular Android e conferir que cai na ficha do Sacou.

## Passo a passo

### A. Pelo app do Instagram (mais simples)

1. Conta profissional (criador ou empresa) no perfil do Sacou. Se ainda for pessoal: Configurações › Tipo de conta e ferramentas › Mudar para conta profissional.
2. Publicar o Reels com `anuncio.mp4`, capa `capa.png` (em "Editar capa" › "Adicionar da galeria") e a legenda do texto 1. Pôr o link da loja na bio.
3. No Reels publicado, tocar em **Turbinar**.
4. **Objetivo:** "Mais visitas ao site". Endereço: o link com origem marcada acima. Botão: "Saiba mais" (ou "Instalar", se aparecer).
5. **Público:** "Criar o seu".
   - Locais: **Brasil** (o país inteiro).
   - Interesses: "Voleibol" e "Vôlei de praia".
   - Idade: 20 a 45. Gênero: todos.
6. **Orçamento e duração:** 7 dias, cerca de R$ 14 por dia (R$ 100 no total). O app mostra o total antes de confirmar: é o teto do anúncio.
7. Pagamento (Pix ou cartão) e **Turbinar post**. A Meta revisa em algumas horas.

### B. Pelo Gerenciador de Anúncios (se quiser filtrar por Android)

O caminho A não deixa escolher o sistema do celular. No Gerenciador de Anúncios (computador, `business.facebook.com`): campanha com objetivo **Tráfego**, destino "Site" com o link acima, mesmo público do passo 5, em "Dispositivos" só **Android**, posicionamentos Instagram Reels, Stories e Feed, orçamento **total** de R$ 100 com data de fim em 7 dias. Peças: o vídeo para Reels e Stories, os PNG de feed para o Feed e os de stories para Stories.

### Teto de gasto

Além do orçamento total do anúncio, pôr um **limite de gastos da conta** de R$ 100 (Gerenciador de Anúncios › Cobrança e pagamentos › Limite de gastos da conta). Assim nenhum erro de configuração passa do valor combinado.

## Onde ver as instalações por campanha

1. **Play Console** › Sacou › **Crescer usuários** (Grow users) › **Desempenho da página da loja** (Store performance) › **Origens de tráfego** (Traffic sources). Lá aparecem visitantes da ficha e aquisições por origem; a tabela de **campanhas UTM** mostra a linha `meta / pago / teste1`. Os nomes do menu mudam de vez em quando; se não achar, procurar "UTM" na busca do Console.
2. Os dados chegam com 1 a 2 dias de atraso, e linhas com poucos usuários podem ficar escondidas. Com um teste pequeno, é normal o número aparecer baixo ou zerado: por isso a regra abaixo olha o banco, não só o Console.
3. No relatório do Instagram (Painel profissional › Anúncios), olhar **cliques no link** e custo por clique, só para conferir que o anúncio rodou. Não é o resultado.

## Como avaliar (regra de `09-orcamento.md`)

1. Marcar a data de início e de fim e a cidade numa linha da planilha particular do Gabriel (fora do repositório).
2. **14 dias depois do início**, contar no banco os **grupos novos que fizeram a primeira rodada** criados nesse período, com rodada naquela cidade. Somar quem disser "vi no Instagram" quando o Gabriel perguntar "como você conheceu o Sacou?".
3. **Custo por grupo ativo** = gasto total ÷ esses grupos. Zero grupo = o anúncio não funcionou para o Sacou agora, mesmo com muitas instalações.
4. **Curtida, visualização, alcance e seguidor não contam.** Instalação sozinha também não decide: o que vale é grupo com rodada jogada.
5. Antes de repetir, o Gabriel decide quanto aceita pagar por grupo ativo. Se passar disso, parar e voltar ao caminho R$ 0.

## O que não prometer no texto nem nos comentários

Só o que as capturas mostram: sorteio equilibrado (diferença entre os times), placar com rotação e quem saca, posições no saque, números da partida (saldo, saques, pontos), cartinha e aba Eu (partidas, vitórias, saldo, sequência). Nada de "estatística avançada" além disso. **Nada** de Pro, preço ou "grátis para sempre", notificação ("avisa quando abrir vaga"), votação de MVP, versão para iPhone, número de usuários ou depoimento. Pergunta sobre iPhone: "o app ainda é só Android; pelo link da rodada dá para confirmar presença no navegador". Nada de dado pessoal: nenhum nome real, foto ou print de grupo de verdade nas peças ou nas respostas.

## Registro: teste1 no ar (18/12/2026)

- Publicado em 18/12/2026 pelo Gabriel no Gerenciador de Anúncios da Meta.
- Campanha "Sacou · teste1 · Android BR · R$100" (Tráfego, visualizações da página de destino), R$ 100 no total, de 18/12 a 25/12/2026.
- Conjunto: Brasil, 20–45 anos (mínimo 18), interesses Voleibol e Voleibol de praia, só celulares Android, posicionamentos Advantage+.
- Anúncio: vídeo `anuncio.mp4` (18 s, sem música), 3 textos principais (equilíbrio, rotação, estatísticas), título "Times equilibrados em um toque", botão Baixar, link com `utm_campaign=teste1`. Página do Facebook "Sacou" usada também como identidade no Instagram e no Threads. Aprimoramentos de IA da Meta desligados.
- **Avaliação em 01/01/2027:** contar no banco os grupos novos criados desde 18/12 e quantos fizeram a primeira rodada; cruzar com as instalações de `utm_campaign=teste1` no Play Console.
