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

Só entram anúncios com **a mesma arte da carta no FM** (veja [Artes](#artes)). Os que têm a arte confirmada mostram "✓ arte do FM" e os que não deu para confirmar mostram "⚠ arte não verificada" (há uma opção para escondê-los).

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
| `npm run server` | API que salva a coleção (lê `.env.local`) |
| `npm start` | Produção: API + front buildado (lê `.env.production`) |
| `npm run build` | Typecheck + build de produção em `dist/` |
| `npm run typecheck` | Só o typecheck |
| `npm run fetch-data` | Regenera `src/data/fm-db.json` e baixa as imagens |
| `npm run fetch-art` | Regenera `src/data/art-prints.json` (requer as imagens) |

## Banco de dados

A coleção é salva por uma API pequena em [`server/`](server/index.ts), que não depende de banco nenhum: ela só conhece a interface `StateRepository` ([`server/repositories/types.ts`](server/repositories/types.ts)). O banco é escolhido por `STORAGE_DRIVER`:

| Driver | O que faz | Configuração |
| --- | --- | --- |
| `file` (padrão) | JSON local, sem dependências | `DATA_FILE` (padrão `data/state.json`) |
| `mongo` | MongoDB / Atlas | `MONGODB_URI`, `MONGODB_DB`; o driver `mongodb` é dependência opcional |
| `memory` | Só em memória, para testes | — |

Para usar outro banco, crie um arquivo em `server/repositories/` que implemente `get`, `put` e `close` e registre-o em `DRIVERS`, em [`server/repositories/index.ts`](server/repositories/index.ts).

Credenciais ficam só no servidor, nunca no navegador. Copie `.env.example` para `.env.local` (dev) ou `.env.production` (prod); os dois estão no `.gitignore`. Depois rode `npm run server` e `npm run dev` em dois terminais.

O `localStorage` continua como cache: sem a API, o app avisa ("⚠ só local") e segue funcionando só no navegador. Na primeira conexão com um banco vazio, o app sobe a coleção que já estava no navegador.

## Dados

`src/data/fm-db.json` vem no repositório e é gerado por [`scripts/fetch-fm-db.ts`](scripts/fetch-fm-db.ts) a partir do [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev). O site embute a base num bundle JS; o script acha o chunk certo, extrai cartas, duelistas e taxas de drop e grava em JSON.

O nome oficial no TCG (que é o que a MYP usa) vem da API do [YGOPRODeck](https://ygoprodeck.com/api-guide/). O cruzamento é feito pelo password e, se não achar, pelo nome normalizado. 706 das 722 cartas casam; as 16 restantes são, na maioria, rituais que só existem no FM.

As imagens das cartas não ficam no repositório. Elas são baixadas para `public/cards/` pelo `npm run fetch-data`. Com `--lang na|fr|de|it|es` dá para usar as imagens de outras versões do jogo.

## Artes

A MYP anuncia arte alternativa com o mesmo nome da carta (o RA04-EN106 do Dark Magician aparece só como "Dark Magician"), então o nome não basta. E o FM usa as artes **originais do OCG**, que nem sempre são as "clássicas" do TCG: o Dark Magician e o Blue-Eyes do LOB, por exemplo, têm artes diferentes das do FM.

Só 27 cartas do FM têm mais de uma arte no TCG; para as outras, qualquer impressão serve. Para essas 27, [`scripts/fetch-art-prints.ts`](scripts/fetch-art-prints.ts) gera `src/data/art-prints.json`:

1. As artes conhecidas da carta vêm do YGOPRODeck.
2. A arte do FM é a mais parecida com a imagem da carta no FM. Quando a imagem não decide (as 8 artes do Blue-Eyes são parecidas demais), o password da carta desempata.
3. Para cada impressão listada na galeria da carta no [Yugipedia](https://yugipedia.com) (só EN/PT), a imagem é comparada por hash perceptual com as artes conhecidas. Empate técnico vira "inconclusivo" em vez de chute.
4. O resultado é um mapa `set-número | variante | raridade → arte do FM?`. A raridade entra porque numa mesma impressão a arte pode mudar com ela.

Na loja, o id do produto na MYP (`yugioh_ra04-en106aa4`) e a raridade do anúncio identificam a impressão nesse mapa ([`src/myp/artKey.ts`](src/myp/artKey.ts)). Nenhuma imagem da MYP é baixada.

As chamadas ao Yugipedia ficam em cache em `.cache/art` e respeitam o limite de requisições do site.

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
    artKey.ts            identificação da impressão e checagem da arte
    types.ts
server/
  index.ts               API (GET/PUT /api/state) e, em produção, o front buildado
  repositories/          StateRepository + drivers file, mongo e memory
scripts/fetch-fm-db.ts   extração da base do FM DB + nomes do TCG
scripts/fetch-art-prints.ts  mapa de impressões com a arte do FM
```

A coleção fica no banco configurado (via `server/`) com cópia no `localStorage`; a sincronização está em `src/useAppState.ts`.

## Próximos passos

- Extensão do Chrome para o crawler: colar só a URL da loja, sem precisar do console.
- Adicionar ao carrinho da MYP direto do app.
- Autenticação de verdade antes de expor a API publicamente.

## Créditos

- Base de cartas e drops: [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev).
- Nomes do TCG e artes: [YGOPRODeck](https://ygoprodeck.com).
- Impressões por carta: [Yugipedia](https://yugipedia.com).
- Yu-Gi-Oh! é marca da Konami. Projeto pessoal, sem fins comerciais e sem afiliação com a Konami nem com a MYP Cards.
