# FM Collection

Gerenciador de coleção para as **722 cartas do Yu-Gi-Oh! Forbidden Memories**. Você marca o que tem, vê onde cada carta fica na sua pasta e encontra nas lojas da [MYP Cards](https://mypcards.com) o que falta, com a arte certa.

Funciona no navegador ou como programa para Windows, com as mesmas telas.

![Coleção](docs/screenshots/collection.webp)

## O que dá para fazer

- **Montar a coleção:** um clique adiciona a carta, outro remove, e <kbd>Ctrl+Z</kbd> desfaz. Dá para marcar cópias e **★ Quero** nas prioridades.
- **Ver como na pasta:** cada carta tem folha, página e casa. A visualização **Pasta** mostra a coleção como um fichário aberto, com 4, 9, 12 ou 16 cartas por página.
- **Achar qualquer carta:** pelo nome do FM, do TCG ou em português, ou pelo número.
- **Filtrar:** por categoria, tipo, atributo, guardian star, nível, ATK, coleção do TCG e se a carta existe no TCG, inclusive as que lá têm **outro nome** (Cursebreaker é De-Spell, Oscillo Hero #2 é Wattkid) e as que só saíram no Japão.
- **Ver de onde a carta veio:** o detalhe mostra a primeira impressão no TCG, com a imagem do booster ou deck.
- **Comparar as artes censuradas:** as 55 cartas que o TCG alterou, com antes e depois lado a lado.
- **Backup:** exportar e importar a coleção.

![Visualização em pasta](docs/screenshots/binder.webp)

![Artes censuradas, antes e depois](docs/screenshots/censored.webp)

## Comprar na MYP

- **Melhores lojas:** o ranking das lojas que têm mais cartas suas e o **carrinho perfeito**: a compra em várias lojas que leva mais cartas dentro do seu limite, com frete. No desktop, a busca é automática.
- **Uma loja:** os anúncios de uma loja só com **a arte do FM** (que nem sempre é a da carta em inglês), com carrinho que vai direto para a MYP e **limites para montar sozinho**: total, preço por carta e quanto aceitar acima do menor preço da MYP. Ao lado de cada anúncio aparece o **menor preço da MYP** por estado. Os dois modos filtram por **idioma** (português e inglês, por padrão).

As buscas usam sempre o nome da carta no TCG.

![Melhores lojas](docs/screenshots/buy-best.webp)

## Cartas para imprimir

Algumas cartas só existem no FM. A pasta [`cartas-para-imprimir/`](cartas-para-imprimir/) tem **16** cartas (essas 15 e a Dark Magic Ritual, que no TCG se chama Black Magic Ritual) prontas para imprimir em tamanho real, com texto do jogo ou no estilo do TCG, também em [folhas A4 em PDF](cartas-para-imprimir/folhas/) com marcas de corte. A Invisible Wire também vem na versão em inglês, com a arte recriada por [Mr-Artista](https://www.deviantart.com/mr-artista/art/Invisible-Wire-1268906502): [texto do jogo](cartas-para-imprimir/texto-do-jogo/684%20Invisible%20Wire%20%28inglesa%29.jpg) e [texto do TCG](cartas-para-imprimir/texto-tcg/684%20Invisible%20Wire%20%28inglesa%29.jpg).

As **151** que só saíram no Japão também estão prontas, em [`so-no-japao/`](cartas-para-imprimir/so-no-japao/), com o texto do jogo em inglês. As folhas A4 delas são [geradas com os scripts](cartas-para-imprimir/README.md#cartas-que-só-saíram-no-japão).

![As 16 cartas para imprimir](cartas-para-imprimir/previa.webp)

## Instalar e rodar

**Windows:** `npm run desktop:dist` gera o instalador em `apps/desktop/release/`. A coleção fica no computador ou num MongoDB, escolhido em **Configurações**.

**Navegador** (Node.js 22.18+):

```bash
npm install
npm run server       # API (opcional; sem ela, salva só no navegador)
npm run dev          # http://localhost:5173
```

Os detalhes de cada tela, todos os comandos, os bancos suportados e como o projeto funciona por dentro estão em [docs/DETALHES.md](docs/DETALHES.md).

## Créditos

- Base de cartas, drops e ícones de tipo: [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev).
- Nomes do TCG e em português, artes e ícones de atributo: [YGOPRODeck](https://ygoprodeck.com). Impressões por carta: [Yugipedia](https://yugipedia.com).
- Cartas para imprimir: artes do pacote Forbidden Memories HD (Unchiga, X@nder) e molduras do [yugioh-card](https://github.com/kooriookami/yugioh-card) (MIT).
- Yu-Gi-Oh! e a arte da logo são da Konami. Projeto pessoal, sem fins comerciais e sem afiliação com a Konami nem com a MYP Cards.
