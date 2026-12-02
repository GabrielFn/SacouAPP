# Imagens da ficha da Play Store

Peças prontas em `export/` (PNG 24 bits, sem alfa, menos de 300 KB cada): 8 capturas 1080 x 1920, a reserva `reserva-eu.png` e o destaque 1024 x 500. Especificação e regras: `docs/marketing/04-midias-da-loja.md`.

## Como regerar

```sh
node design/loja/exportar.mjs
```

Usa o Chrome ou o Edge instalado em modo headless (`CHROME_PATH` aponta outro navegador) e não tem dependência nova. O gabarito é `gerador.html` (`?id=01` ... `?id=08`, `reserva-eu`, `destaque`); legendas, recorte e fundo de cada peça ficam no objeto `PIECES` do arquivo.

Para trocar uma captura (a `01-quadra.png` já é a v2, sem círculos sobrepostos): substituir o arquivo em `capturas/` com o mesmo nome (2400 x 1080, paisagem) e rodar o script. Se o tamanho mudar, ajustar `crop` em `PIECES`.

## Capturas

Tiradas no emulador Android com a massa de dados fictícia (grupo "Vôlei de Quinta", jogadores inventados). `capturas/` guarda os originais. O gerador troca a barra de status real por uma limpa (19:00, wi-fi e bateria cheios), corta a barra de gesto e os trechos que não podem aparecer (selo Pro na criação de grupo; botão cortado no fim de partida). Fontes: Barlow Condensed e Inter, as mesmas do app (`fontes/`). O destaque usa `icone-loja-512.png` (ADR 0059).

## Legendas e texto alternativo (até 140 caracteres)

| Peça | Legenda | Texto alternativo |
|---|---|---|
| 01 | Placar, rotação e fila na mesma tela | Modo quadra do Sacou com placar 15 a 18, os dois times em quadra, time sacando e fila de reservas. Dois cartões ampliados (placar do Laranja e do Azul) ligados ao celular. |
| 02 | Quem perde sai, o app diz quem entra | Fim de partida: Laranja venceu por 25 a 15 e o app mostra quem sai e quem entra na próxima partida. Cartão ampliado com "Saem: Léo / Entram: Lipe" e a frase de troca. |
| 03 | Times equilibrados em um toque | Sorteio de times com diferença 0,0 ("ótimo"), dois times de seis jogadores e a fila de reservas. |
| 04 | Seus números em cada partida | Tela da partida com a evolução do placar e o bloco "Você nesta partida": saldo, saques e pontos. |
| 05 | Presença e times num só lugar | Rodada com 13 de 20 confirmados, botão de mandar o link e os times Laranja e Azul já sorteados. |
| 06 | Resumo pronto pra mandar no grupo | Resumo da rodada com o time que mais venceu, a maior sequência e o botão para mandar ao grupo. |
| 07 | Sua cartinha com os números do jogo | Cartinha do jogador com avatar, posição e estatísticas: partidas, vitórias, saldo, sequência e presença. |
| 08 | Seu racha, suas regras | Escolha do jeito de começar o grupo: do zero, pelada descontraída ou racha organizado. |
| reserva-eu | Seus números num só lugar | Aba Eu com estatísticas do jogador, desempenho por grupo e a lista das suas partidas. |
| destaque | (sem legenda: "Sacou" e "O app do racha de vôlei.") | Sacou, o app do racha de vôlei: silhueta de jogadora sacando sobre fundo laranja. |

## Decisões de design

Legenda em Barlow Condensed ExtraBold 124 px (entrelinha 1,05, espaçamento -0,02 em), azul-marinho sobre laranja (contraste 5,5:1) e creme (15:1), no máximo 2 linhas e 20% da altura; faixa amarela de 96 x 16 como único detalhe. Mesmo celular em todas as peças (larguras e raio iguais), sombra em camadas no lugar de borda, espaçamentos na escala 8/16/24/32/48/64/96, fundos alternando laranja e creme com degradê suave.
