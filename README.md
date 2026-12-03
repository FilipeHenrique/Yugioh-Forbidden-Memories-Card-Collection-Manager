# FM Collection

Gerenciador de coleção para as **722 cartas do Yu-Gi-Oh! Forbidden Memories**, com um crawler que procura nas lojas da [MYP Cards](https://mypcards.com) as cartas que ainda faltam e monta a lista de compras.

![Coleção](docs/screenshots/collection.png)

## Funcionalidades

### Coleção
- Todas as 722 cartas do FM com imagem, número, tipo, atributo, nível, ATK/DEF e guardian stars.
- **Clique na carta** para marcar que você tem. As que faltam ficam em cinza e a barra no topo mostra o progresso.
- **★ Quero** marca as cartas que têm prioridade de compra.
- Quantidade de cópias por carta (o selo ×2 aparece na imagem).
- **Marcar/desmarcar filtradas** de uma vez, útil para o cadastro inicial.
- **Exportar/Importar** a coleção em JSON, como backup.

### Filtros
Tenho / Faltam / Quero, categoria (monstro, magic, equip, ritual, trap), tipo de monstro, atributo, guardian star, faixa de nível, ATK mínimo, **duelista que dropa a carta** e se a carta existe no TCG. Busca por nome (FM ou TCG) ou pelo número. Ordena por nº, nome, ATK, DEF ou nível.

![Filtros: dragões que faltam, por ATK](docs/screenshots/filters.png)

### Detalhes da carta
Atributos, password, descrição, nome oficial no TCG, quantidade, **todos os drops por duelista com a probabilidade** e link para buscar a carta na MYP.

![Detalhes da carta](docs/screenshots/card-detail.png)

### Crawler MYP
Procura numa loja da MYP as cartas que faltam (ou só as ★) e mostra os anúncios por carta, já filtrados pelas suas preferências:

- **Estado aceito:** M, NM, SP, MP, HP, DM.
- **Prioridade:** mais barato ou maior raridade (de Common até Starlight / Quarter Century).
- **Preço máximo por carta.**

Você escolhe os anúncios, vê o total e copia a lista com os links para montar o carrinho. O crawler guarda todos os anúncios da loja, então mudar os filtros depois não exige escanear de novo.

![Crawler MYP](docs/screenshots/crawler.png)

#### Como usar
A MYP fica atrás do Cloudflare e o navegador não deixa um site ler páginas de outro (CORS). Por isso a busca roda **dentro da aba da própria loja**, como se você estivesse navegando:

1. Na aba **Crawler MYP**, ajuste as preferências e clique em **Copiar script**.
2. Abra a loja (ex.: `https://mypcards.com/NomeDaLoja`), abra o console (<kbd>F12</kbd> → Console), cole o script e aperte Enter. Se o Chrome pedir, digite `allow pasting` antes.
3. O script faz uma busca por carta, uma de cada vez e com intervalo entre elas, e mostra um painel com o progresso. No fim, clique em **Copiar resultado**.
4. Cole o JSON em **Importar resultado** no app.

## Rodando

Requer Node.js 22.18+ (o script de dados é TypeScript executado direto pelo Node).

```bash
npm install
npm run fetch-data   # baixa as imagens das cartas para public/cards (só na primeira vez)
npm run dev          # http://localhost:5173
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Typecheck + build de produção em `dist/` |
| `npm run typecheck` | Só o typecheck |
| `npm run fetch-data` | Regenera `src/data/fm-db.json` e baixa as imagens |

## Dados

`src/data/fm-db.json` vem no repositório e é gerado por [`scripts/fetch-fm-db.ts`](scripts/fetch-fm-db.ts) a partir do [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev). O site embute a base num bundle JS; o script acha o chunk certo, extrai cartas, duelistas e taxas de drop e grava em JSON.

O nome oficial no TCG (que é o que a MYP usa) vem da API do [YGOPRODeck](https://ygoprodeck.com/api-guide/). O cruzamento é feito pelo password e, se não achar, pelo nome normalizado. 706 das 722 cartas casam; as 16 restantes são, na maioria, rituais que só existem no FM.

As imagens das cartas não ficam no repositório. Elas são baixadas para `public/cards/` pelo `npm run fetch-data`. Com `--lang na|fr|de|it|es` dá para usar as imagens de outras versões do jogo.

## Estrutura

```
src/
  data/fm-db.json        base de cartas, duelistas e drops
  data.ts                tipos, índices e helpers sobre a base
  storage.ts             persistência (localStorage, atrás da interface CollectionStore)
  useAppState.ts         estado da coleção e ações
  components/            CollectionView, CardModal, MypView, BackupMenu
  myp/
    scanner.ts           script que roda na página da loja da MYP
    prefs.ts             filtros de estado, ranking de raridade e ordenação
    types.ts
scripts/fetch-fm-db.ts   extração da base do FM DB + nomes do TCG
```

A coleção fica no `localStorage` do navegador. Para usar um backend, implemente `CollectionStore` (`load`/`save`) em `src/storage.ts`.

## Próximos passos

- Extensão do Chrome para o crawler: colar só a URL da loja, sem precisar do console.
- Adicionar ao carrinho da MYP direto do app.
- Persistência fora do navegador.

## Créditos

- Base de cartas e drops: [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev).
- Nomes do TCG: [YGOPRODeck](https://ygoprodeck.com).
- Yu-Gi-Oh! é marca da Konami. Projeto pessoal, sem fins comerciais e sem afiliação com a Konami nem com a MYP Cards.
