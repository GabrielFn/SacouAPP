# Peças do anúncio pago (teste 1)

Peças para o teste de anúncio no Instagram (`docs/marketing/13-anuncios.md`), feitas só com as capturas de `design/loja/capturas/` (emulador, grupo fictício "Vôlei de Quinta"). Mesma identidade das imagens da loja: laranja, azul-marinho, creme e amarelo; Barlow Condensed e Inter (`design/loja/fontes/`); o mesmo celular (792 px, raio 72, sombra em camadas).

## Peças (`export/`)

| Arquivo | Formato | Uso |
|---|---|---|
| `anuncio.mp4` | 1080 x 1920, 30 fps, 18,6 s, H.264 High + AAC mudo, yuv420p, cerca de 3,5 MB (abertura com vídeo do Pexels + base do script) | Reels e Stories |
| `capa.png` | 1080 x 1920 | Capa do Reels (o texto fica dentro do recorte 3:4 da grade do perfil) |
| `lista-feed.png`, `sorteio-feed.png`, `quem-sai-feed.png` | 1080 x 1350 (4:5) | Feed |
| `lista-stories.png`, `sorteio-stories.png`, `quem-sai-stories.png` | 1080 x 1920 (9:16) | Stories e Reels como imagem |

PNG de 24 bits, sem alfa, todos abaixo de 250 KB. Nos formatos 9:16, todo texto fica entre y = 269 e y = 1536 (zona segura: fora dos 14% de cima e dos 20% de baixo, onde o Instagram põe nome, legenda e botão).

## Como regerar

```sh
node design/anuncios/exportar.mjs            # tudo (cerca de 1 minuto)
node design/anuncios/exportar.mjs video      # só o vídeo
node design/anuncios/exportar.mjs imagens    # só a capa e as 6 imagens
node design/anuncios/exportar.mjs quadro 9.5 # um quadro do vídeo, para conferir (vai para QUADRO_DIR ou a pasta temporária)
```

Precisa do Node 22 ou mais novo (WebSocket nativo), do Chrome ou do Edge (`CHROME_PATH` aponta outro) e do `ffmpeg` no PATH. Sem dependência nova.

- `anuncio.html` é o gabarito. `?peca=video` monta o vídeo e expõe `render(t)`, uma função pura do tempo (não usa o relógio); `?peca=capa` e `?peca=<mensagem>-<feed|stories>` montam as imagens. Textos, recortes e tempos ficam em `MESSAGES`, `STATIC_LAYOUT` e `SCENES`.
- `exportar.mjs` abre o navegador headless com `--remote-debugging-port`, conversa pelo DevTools Protocol, chama `render(i / 30)` para cada quadro, tira `Page.captureScreenshot` e manda os PNG direto para o `ffmpeg` (`-crf 20`, `+faststart`, áudio AAC silencioso, porque algumas plataformas recusam vídeo sem faixa de áudio).
- Para trocar uma captura, substitua o arquivo em `design/loja/capturas/` e rode o script; se a tela mudar de altura, ajuste o recorte (`crop`) no gabarito.

## Roteiro do vídeo (16 s, mudo)

| Tempo | Cena | Texto na tela |
|---|---|---|
| 0 a 2,9 s | Fundo azul-marinho e uma lista colada com nome riscado e "13. Caio??" | **Quem organiza racha de vôlei sabe: Lista bagunçada. Time desequilibrado. "Quem sai?"** |
| 2,9 a 5,6 s | Rodada com 13/20 confirmados; um toque em "Mandar link da rodada" | **Cada um confirma pelo link** |
| 5,6 a 8,2 s | Sorteio com diferença 0,0 entre os times | **Times equilibrados em um toque** |
| 8,2 a 11,2 s | Fim de partida e cartão ampliado com "Saem: Léo / Entram: Lipe" | **Quem perde sai, o app diz quem entra** |
| 11,2 a 13,4 s | Resumo da rodada com o botão de mandar ao grupo | **Resumo pronto pra mandar no grupo** |
| 13,4 a 16 s | Ícone, nome e chamada | **Sacou · O app do racha de vôlei · Grátis na Play Store** |

Movimento: cada cena entra com o título subindo 40 px e o celular 96 px logo depois (0,5 a 0,6 s, ease-out forte `cubic-bezier(.23, 1, .32, 1)`); a cena que sai some em 0,18 s antes da próxima entrar, para dois blocos de texto nunca se sobreporem; o fundo troca de cor em 0,3 s. Durante a cena, o celular sobe só 18 px, devagar. Sem zoom, giro nem efeito.

## Legendas e texto alternativo

| Peça | Mensagem | Texto alternativo |
|---|---|---|
| `anuncio.mp4` | Jogo em quadra e rede, depois a dor do organizador, depois rodada, sorteio, quem sai e resumo | Vídeo de 18,6 s: abre com um jogo de vôlei em quadra coberta e a rede, com "Todo racha de vôlei começa igual..."; depois a lista de racha bagunçada; depois as telas do Sacou com a rodada e o link, o sorteio equilibrado, quem sai e quem entra ao fim da partida e o resumo da rodada; fecha com o ícone e "Grátis na Play Store". |
| `capa.png` | Lista, sorteio e quem perde sai. Sem bagunça no grupo. | Capa azul-marinho com o título "Lista, sorteio e quem perde sai", a tela do placar do Sacou e o ícone com "Grátis na Play Store". |
| `lista-*` | Chega de lista copiada e colada | Tela da rodada do Sacou com 13 de 20 confirmados e o botão "Mandar link da rodada"; embaixo, ícone e "Grátis na Play Store". |
| `sorteio-*` | Time equilibrado, sem panelinha | Tela de sorteio do Sacou com diferença 0,0 entre os times Laranja e Azul; embaixo, ícone e "Grátis na Play Store". |
| `quem-sai-*` | Quem perde sai? O app diz quem entra | Fim de partida no Sacou: Laranja venceu por 25 a 15 e um cartão ampliado mostra "Saem: Léo / Entram: Lipe". |

## O que as peças não mostram nem prometem

Nada de Pro, preço, notificação, votação de MVP, iPhone ou depoimento. Nomes e grupo são fictícios. O sorteio mostra notas porque é a tela do admin; a própria tela diz que só admins veem as notas.

## Abertura com vídeo do Pexels (2,6 s)

`exportar.mjs` gera só a base (`export/anuncio-15s.mp4`, fora do Git). O `export/anuncio.mp4` publicado tem, antes dela, 2,6 s de vídeo de banco de imagens com a legenda "Todo racha de vôlei / começa igual...":

- 1,6 s de [pexels.com/video/6217386](https://www.pexels.com/video/drone-footage-of-a-volleyball-match-6217386/) (jogo em quadra coberta, de longe), a partir de 0,4 s;
- 1,0 s de [pexels.com/video/6217268](https://www.pexels.com/video/the-moving-net-6217268/) (rede), a partir de 1,0 s.

Licença do Pexels: uso comercial livre, sem crédito obrigatório, mas **sem sugerir que as pessoas filmadas usam ou apoiam o Sacou**. Por isso o vídeo de jogo só aparece como clima, de longe, e as telas do app vêm depois, separadas. Os originais não entram no Git; para regerar, baixe os dois clipes e junte com o ffmpeg (escala 1080x1920, 30 fps, faixa azul-marinho a 55% em y=380 com 330 de altura, Barlow Condensed ExtraBold 118 px em branco e amarelo `#FFC93C`, concat com a base e áudio mudo).
