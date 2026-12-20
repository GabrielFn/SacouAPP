# Peças do anúncio pago (teste 1)

Peças para o teste de anúncio no Instagram, focadas em três diferenciais: **times equilibrados, rotação e estatísticas** (Gabriel, 18/12/2026) (`docs/marketing/13-anuncios.md`), feitas só com as capturas de `design/loja/capturas/` (emulador, grupo fictício "Vôlei de Quinta"). Mesma identidade das imagens da loja: laranja, azul-marinho, creme e amarelo; Barlow Condensed e Inter (`design/loja/fontes/`); o mesmo celular (792 px, raio 72, sombra em camadas).

## Peças (`export/`)

| Arquivo | Formato | Uso |
|---|---|---|
| `anuncio.mp4` | 1080 x 1920, 30 fps, 18 s, H.264 High + AAC mudo, yuv420p, cerca de 3,6 MB (abertura de 2,6 s com vídeo do Pexels + base de 15,4 s do script) | Reels e Stories |
| `anuncio-com-musica.mp4` | O mesmo vídeo (imagem copiada sem recodificar) com música: AAC 192 kbps, 48 kHz, -14 LUFS (ver "Música") | Anúncio de instalação na Meta desde 19/12/2026 |
| `capa.png` | 1080 x 1920 | Capa do Reels (o texto fica dentro do recorte 3:4 da grade do perfil) |
| `equilibrio-feed.png`, `rotacao-feed.png`, `estatisticas-feed.png` | 1080 x 1350 (4:5) | Feed |
| `equilibrio-stories.png`, `rotacao-stories.png`, `estatisticas-stories.png` | 1080 x 1920 (9:16) | Stories e Reels como imagem |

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

## Roteiro do vídeo (18 s, mudo)

Tempos do `anuncio.mp4` publicado (a base começa em 2,6 s; em `SCENES` os tempos são da base, 2,6 s a menos).

| Tempo | Cena | Texto na tela |
|---|---|---|
| 0 a 2,6 s | Abertura do Pexels: jogo em quadra coberta e a rede | **Todo racha tem / aquela panelinha...** |
| 2,6 a 5,4 s | Fundo azul-marinho e um papel com os placares do racha (25 × 8, 25 × 11, 25 × 6) | **Quem joga racha de vôlei conhece: Jogo de 25 a 8. Rotação errada. "Quem saca agora?"** |
| 5,4 a 7,9 s | Sorteio com diferença 0,0 entre os times | **Times equilibrados em um toque** |
| 7,9 a 11,2 s | Modo quadra (placar 15 a 18, posições no momento do saque) e cartão ampliado com "Pedrão · 5x1 · rotação 4 · Sacando" | **Placar com rotação** · Quem saca e onde cada um fica. |
| 11,2 a 13,5 s | Partida com a evolução do placar e "Você nesta partida" (saldo, saques, pontos) | **Os números de cada partida** |
| 13,5 a 15,6 s | Cartinha da Ana (partidas, vitórias, saldo, sequência, presença) | **Seus números de cada racha** |
| 15,6 a 18 s | Ícone, nome e chamada | **Sacou · O app do racha de vôlei · Grátis na Play Store** |

Movimento: cada cena entra com o título subindo 40 px e o celular 96 px logo depois (0,5 a 0,6 s, ease-out forte `cubic-bezier(.23, 1, .32, 1)`); a cena que sai some em 0,18 s antes da próxima entrar, para dois blocos de texto nunca se sobreporem; o fundo troca de cor em 0,3 s. Durante a cena, o celular sobe só 18 px, devagar. Sem zoom, giro nem efeito.

## Legendas e texto alternativo

| Peça | Mensagem | Texto alternativo |
|---|---|---|
| `anuncio.mp4` | Jogo em quadra e rede, a dor do time desequilibrado e da rotação, depois sorteio, quadra com rotação, números da partida e cartinha | Vídeo de 18 s: abre com um jogo de vôlei em quadra coberta e a rede, com "Todo racha tem aquela panelinha..."; depois placares de 25 a 8 e "Quem saca agora?"; depois as telas do Sacou com o sorteio equilibrado, o placar com rotação e quem saca, os números da partida e a cartinha do jogador; fecha com o ícone e "Grátis na Play Store". |
| `capa.png` | Times equilibrados, rotação e estatísticas. O racha de vôlei sem panelinha. | Capa azul-marinho com o título "Times equilibrados, rotação e estatísticas", a tela do placar do Sacou e o ícone com "Grátis na Play Store". |
| `equilibrio-*` | Times equilibrados, sem panelinha | Tela de sorteio do Sacou com diferença 0,0 entre os times Laranja e Azul; embaixo, ícone e "Grátis na Play Store". |
| `rotacao-*` | Quem saca e onde cada um fica | Modo quadra do Sacou com placar 15 a 18 e as posições no saque; cartão ampliado com "Pedrão, 5x1, rotação 4, Sacando". |
| `estatisticas-*` | Seus números de cada racha | Aba Eu do Sacou com 4 partidas, 3 vitórias (75%), saldo +13 e maior sequência; embaixo, ícone e "Grátis na Play Store". |

## O que as peças não mostram nem prometem

Nada de Pro, preço, notificação, votação de MVP, iPhone ou depoimento. Os números são só os que as telas mostram (diferença do sorteio, rotação e quem saca, saldo, saques e pontos da partida, cartinha). Nomes e grupo são fictícios. O sorteio mostra notas porque é a tela do admin; a própria tela diz que só admins veem as notas.

## Abertura com vídeo do Pexels (2,6 s)

`exportar.mjs` gera só a base (`export/anuncio-15s.mp4`, 15,4 s, fora do Git). O `export/anuncio.mp4` publicado tem, antes dela, 2,6 s de vídeo de banco de imagens com a legenda "Todo racha tem / aquela panelinha...", que leva ao gancho da base ("Jogo de 25 a 8."):

- 1,6 s de [pexels.com/video/6217386](https://www.pexels.com/video/drone-footage-of-a-volleyball-match-6217386/) (jogo em quadra coberta, de longe), a partir de 0,4 s;
- 1,0 s de [pexels.com/video/6217268](https://www.pexels.com/video/the-moving-net-6217268/) (rede), a partir de 1,0 s.

Licença do Pexels: uso comercial livre, sem crédito obrigatório, mas **sem sugerir que as pessoas filmadas usam ou apoiam o Sacou**. Por isso o vídeo de jogo só aparece como clima, de longe, e as telas do app vêm depois, separadas. Os originais não entram no Git; para regerar, baixe os dois clipes e junte com o ffmpeg (escala 1080x1920, 30 fps, faixa azul-marinho a 55% em y=380 com 330 de altura, Barlow Condensed ExtraBold 118 px, linha 1 em branco em y=420 e linha 2 em amarelo `#FFC93C` em y=548, centradas; concat com a base e áudio mudo).

## Música (`anuncio-com-musica.mp4`)

Escolhida pelo Gabriel em 19/12/2026: ["Sports - Sports Music", de GR0ZA](https://pixabay.com/music/beats-sports-sports-music-591727/) (Pixabay, 2:30). Trecho de 3 s a 21 s da faixa, fade de entrada de 0,2 s, fade de saída de 1,5 s a partir de 16,5 s, normalizado para -14 LUFS (pico -1,5 dB). A faixa original (MP3) não entra no Git.

Licença do Pixabay: uso comercial livre em obra maior (como este vídeo), sem crédito obrigatório. **A faixa é "Content ID Registered"**: Facebook e Instagram podem marcar o anúncio automaticamente mesmo com uso legal. Guarde a prova do download (baixar pelo botão "Free download" logado no Pixabay) e o resumo da licença para contestar.

Para regerar:

```sh
ffmpeg -i export/anuncio.mp4 -ss 3 -t 18 -i gr0za-sports-sports-music-591727.mp3 \
  -map 0:v -map 1:a -c:v copy \
  -af "afade=t=in:d=0.2,afade=t=out:st=16.5:d=1.5,loudnorm=I=-14:TP=-1.5:LRA=11" \
  -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart export/anuncio-com-musica.mp4
```
