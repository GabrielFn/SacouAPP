# ADR 0093 · Landing page estática hospedada na Vercel (`sacou.vercel.app`)

**Status:** aceito (02/12/2026), R110. **Decidido por:** orquestrador, a pedido do Gabriel ("uma landing page levando ao app, em sacou.vercel.app").

## Contexto

O piloto precisa de uma página pública que explique o Sacou e leve à Play Store. A API (Cloud Run) serve só as páginas funcionais (rodada, convite, termos, privacidade); a landing é conteúdo de marketing, muda em outro ritmo e não deve exigir deploy da API.

## Decisão

- **D1 · Projeto separado na Vercel**, nome `sacou`, domínio `sacou.vercel.app` (sem domínio próprio por ora, sem gasto). **Root Directory `apps/landing`**, sem build command e com output no próprio diretório.
- **D2 · Página 100% estática:** HTML e CSS escritos à mão, sem framework e sem JavaScript. Imagens em WebP na largura de exibição (o Open Graph é PNG 1200x630, exigência dos rastreadores), fontes WOFF2 locais (Barlow Condensed e Inter, licença OFL, as mesmas do app) com `font-display: swap`. Sem rastreadores, sem cookies, sem terceiros: nada a declarar em `dados-pessoais.md`.
- **D3 · Cabeçalhos de segurança em `apps/landing/vercel.json`:** CSP restrita a `'self'` (`script-src 'none'`, sem estilo inline), HSTS, `nosniff`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`. Cache imutável de um ano em `/assets/fonts`; `/assets/img` com um dia e revalidação; `styles.css` com um dia e revalidação (não tem hash no nome).
- **D4 · Política de privacidade e termos** apontam para as páginas da API de produção (`/privacidade`, `/termos`, ADR 0083); a landing não duplica o texto legal. Sem contato publicado, porque ainda não há e-mail público.
- **D5 · Capturas:** capturas reais do app no emulador Android, com a massa de dados fictícia de teste (`docs/operacao/teste-no-emulador.md`), recortadas no trecho que cada cartão mostra. Imagens sem hash no nome ficam com cache de 1 dia (revalida), para que uma troca chegue a quem já visitou.

## Consequências

- O deploy é do orquestrador (conta da Vercel); o repositório guarda só os arquivos. Mudar a página não toca a API nem o app.
- Prettier cobre a pasta; o ESLint não (não há JS/TS). Os assets binários não passam por formatação.
- Se o domínio próprio vier, basta apontá-lo ao projeto e atualizar `canonical` e as URLs do Open Graph em `index.html`.
