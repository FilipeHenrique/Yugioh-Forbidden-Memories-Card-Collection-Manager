# FM Collection

Gerenciador de coleção para as **722 cartas do Yu-Gi-Oh! Forbidden Memories**. Marque o que você tem, veja onde cada carta fica na pasta e encontre nas lojas da [MYP Cards](https://mypcards.com) o que ainda falta, com a arte certa.

![Coleção](docs/screenshots/collection.webp)

## Funcionalidades

### Coleção
- As 722 cartas do FM com imagem, número, tipo, atributo, nível, ATK/DEF e guardian stars.
- **Clique na carta** para marcar que você tem. As que faltam ficam em cinza, e a barra no topo mostra o progresso. Clique no **nome** para ver os detalhes.
- Desmarcar pede confirmação, para um clique errado não apagar a carta.
- **★ Quero** marca as cartas com prioridade de compra.
- Quantidade de cópias por carta (o selo ×2 aparece na imagem).
- **Marcar/desmarcar filtradas** de uma vez, útil no cadastro inicial.
- **Exportar/Importar** a coleção em JSON, como backup. Antes de substituir, o app mostra o que tem hoje e o que vem no arquivo.

![Confirmação ao desmarcar](docs/screenshots/confirm.webp)

### Pasta
Cada carta mostra onde fica na sua pasta (frente e verso, em ordem de número): a folha, a página e a casa. Na grade, isso aparece num selo compacto (`F3v · p5` mais um mini-grid com a casa marcada); no detalhe da carta, por extenso.

O formato da página é escolhido nos quadradinhos ao lado de Grade/Pasta: **4, 9, 12 ou 16 cartas por página** (o padrão é 3×3). A escolha fica salva com a coleção.

A visualização **▤ Pasta** mostra a coleção como um fichário aberto, uma abertura por vez: verso de uma folha à esquerda, frente da próxima à direita, com quantas cartas de cada página você já tem.
- Folheie com as setas ao lado das páginas ou <kbd>←</kbd> <kbd>→</kbd>; **«** volta ao início.
- Embaixo, digite o número da página e <kbd>Enter</kbd> para ir direto.
- Com filtros ativos, só aparecem as páginas com cartas filtradas, e as demais cartas da página ficam apagadas, para a posição continuar fiel.

![Visualização em pasta](docs/screenshots/binder.webp)

### Filtros e busca
- **Filtros:** tenho / faltam / quero, categoria, tipo de monstro, atributo, guardian star, faixa de nível, ATK mínimo, **duelista que dropa a carta** e se a carta existe no TCG. Os rótulos estão em português (Dragão, Trevas, Sol...).
- **Busca por nome** no FM, no TCG ou **em português** ("mago negro"), sem diferenciar acento, ou pelo número.
- **Ir para carta:** um segundo campo que não filtra, só leva até a carta e a destaca (na pasta, folheia direto até ela). <kbd>↓</kbd>/<kbd>Enter</kbd> vão para a próxima, <kbd>↑</kbd>/<kbd>Shift+Enter</kbd> para a anterior, e <kbd>/</kbd> foca o campo.
- Ordena por nº, nome, ATK, DEF ou nível.

![Filtros: dragões que faltam, por ATK](docs/screenshots/filters.webp)

### Detalhes da carta
Atributos, password, descrição, nome oficial no TCG e em português, posição na pasta, quantidade, **todos os drops por duelista com a probabilidade** e link para buscar a carta na MYP.

![Detalhes da carta](docs/screenshots/card-detail.webp)

### Comprar na MYP
A aba **Comprar** tem dois modos.

**Todas as lojas.** Gera a lista do que falta, ou só das ★, no formato do "comprar por lista" da MYP (`1 Dark Magician`, uma carta por linha). Como a MYP aceita até 100 cartas por vez, a lista vem em partes: copie a parte, cole na MYP, adicione ao carrinho e volte para a próxima (a próxima fica destacada e as já copiadas ficam verdes). É rápido, mas a busca da MYP é só pelo nome e pode trazer arte alternativa. As cartas que só existem no FM ficam de fora, e o app mostra quais são.

![Todas as lojas](docs/screenshots/buy-all.webp)

**Uma loja.** Procura numa loja específica cada carta que falta e mostra só os anúncios com **a arte do FM** (veja [Artes](#artes)):

- **Filtros numa barra só:** estado aceito (M, NM, SP, MP, HP, DM), prioridade (mais barato ou maior raridade), preço máximo e "só arte confirmada". Mudar os filtros não exige escanear de novo.
- **Tabela** ordenável por qualquer coluna, com o nome em português e onde a carta vai na pasta. "● arte do FM" é a impressão confirmada; "● arte não verificada", quando a carta tem várias artes e não deu para confirmar.
- **Carrinho no rodapé:** selecione os anúncios (o checkbox do cabeçalho pega todos) e copie como lista da MYP ou com os links de cada anúncio.
- Cada loja escaneada vira um chip no topo, com a idade do scan.

![Uma loja](docs/screenshots/buy-store.webp)

#### Como escanear uma loja
A MYP fica atrás do Cloudflare, e o navegador não deixa um site ler páginas de outro (CORS). Por isso a busca roda **dentro da aba da própria loja**, como se você estivesse navegando. O scan leva uns 15 minutos e não trava o app:

1. Em **Uma loja → Escanear loja**, digite o nome ou o link da loja e clique em **Copiar script**. A loja vira um chip "aguardando resultado".
2. Abra a loja na MYP, aperte <kbd>F12</kbd> → Console, cole o script e Enter (se o Chrome pedir, digite `allow pasting` antes). Um painel mostra o progresso. Enquanto isso, use o app normalmente ou feche-o: o pendente fica salvo.
3. No fim, clique em **Copiar resultado** no painel, volte ao app e clique em **Colar resultado**. O modal confere o que foi colado (anúncios, cartas, artes descartadas, erros) antes de importar.

![Colar resultado](docs/screenshots/buy-paste.webp)

Se a MYP responder "too many requests", o script **não pula a carta**: pausa (15 s, depois 30 s, 1 min... até 5 min), repete a mesma busca e passa a ir mais devagar. Buscas que falham por outro motivo são repetidas algumas vezes e, se ainda assim falharem, aparecem no fim e no resumo do modal.

## Rodando

Requer Node.js 22.18+ (os scripts são TypeScript executado direto pelo Node).

```bash
npm install
npm run fetch-data   # baixa as imagens das cartas para public/cards (só na primeira vez)
npm run server       # API que salva a coleção (opcional; sem ela, salva só no navegador)
npm run dev          # http://localhost:5173
```

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Front em modo de desenvolvimento |
| `npm run server` | API que salva a coleção (lê `.env.local`) |
| `npm start` | Produção: API + front buildado (lê `.env.production`) |
| `npm run build` | Typecheck + build de produção em `dist/` |
| `npm run typecheck` | Só o typecheck |
| `npm run fetch-data` | Regenera `src/data/fm-db.json` e baixa as imagens |
| `npm run fetch-art` | Regenera `src/data/art-prints.json` (requer as imagens) |

## Onde a coleção é salva

A API em [`server/`](server/index.ts) não depende de banco nenhum: ela só conhece a interface `StateRepository` ([`server/repositories/types.ts`](server/repositories/types.ts)). O banco é escolhido por `STORAGE_DRIVER`:

| Driver | O que faz | Configuração |
| --- | --- | --- |
| `file` (padrão) | JSON local, sem dependências | `DATA_FILE` (padrão `data/state.json`) |
| `mongo` | MongoDB / Atlas | `MONGODB_URI`, `MONGODB_DB`; o driver `mongodb` é dependência opcional |
| `memory` | Só em memória, para testes | — |

Para usar outro banco, crie um arquivo em `server/repositories/` que implemente `get`, `put` e `close` e registre-o em `DRIVERS`, em [`server/repositories/index.ts`](server/repositories/index.ts).

Credenciais ficam só no servidor, nunca no navegador. Copie `.env.example` para `.env.local` (dev) ou `.env.production` (prod); os dois estão no `.gitignore`.

O `localStorage` funciona como cache. Sem a API, o selo no topo mostra "⚠ só local" e o app segue funcionando no navegador. Na primeira conexão com um banco vazio, o app sobe a coleção que já estava no navegador.

A API ainda não tem login. Não a exponha publicamente sem colocar autenticação na frente.

## Dados

`src/data/fm-db.json` vem no repositório e é gerado por [`scripts/fetch-fm-db.ts`](scripts/fetch-fm-db.ts) a partir do [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev). O site embute a base num bundle JS; o script acha o chunk certo, extrai cartas, duelistas e taxas de drop e grava em JSON.

Os nomes oficiais vêm da API do [YGOPRODeck](https://ygoprodeck.com/api-guide/), cruzados pelo password e, se não achar, pelo nome normalizado:
- **TCG (inglês)**, que é o que a MYP usa: 706 das 722 cartas. As 16 restantes são, na maioria, rituais que só existem no FM.
- **Português:** 627 cartas. As outras nunca tiveram impressão em português.

As imagens das cartas não ficam no repositório. Elas são baixadas para `public/cards/` pelo `npm run fetch-data`. Com `--lang na|fr|de|it|es` dá para usar as imagens de outras versões do jogo.

## Artes

A MYP anuncia arte alternativa com o mesmo nome da carta (o RA04-EN106 do Dark Magician aparece só como "Dark Magician"), então o nome não basta. E o FM usa as artes **originais do OCG**, que nem sempre são as "clássicas" do TCG: o Dark Magician e o Blue-Eyes do LOB, por exemplo, têm artes diferentes das do FM.

Só 27 cartas do FM têm mais de uma arte no TCG; para as outras, qualquer impressão serve. Para essas 27, [`scripts/fetch-art-prints.ts`](scripts/fetch-art-prints.ts) gera `src/data/art-prints.json`:

1. As artes conhecidas da carta vêm do YGOPRODeck.
2. A arte do FM é a mais parecida com a imagem da carta no FM. Quando a imagem não decide (as 8 artes do Blue-Eyes são parecidas demais), o password da carta desempata.
3. Para cada impressão listada na galeria da carta no [Yugipedia](https://yugipedia.com) (só EN/PT), a imagem é comparada por hash perceptual com as artes conhecidas. Empate técnico vira "inconclusivo" em vez de chute.
4. O resultado é um mapa `set-número | variante | raridade → arte do FM?`. A raridade entra porque, numa mesma impressão, a arte pode mudar com ela.

Na loja, o id do produto na MYP (`yugioh_ra04-en106aa4`) e a raridade do anúncio identificam a impressão nesse mapa ([`src/myp/artKey.ts`](src/myp/artKey.ts)). Nenhuma imagem da MYP é baixada.

As chamadas ao Yugipedia ficam em cache em `.cache/art` e respeitam o limite de requisições do site.

## Estrutura

```
src/
  data/fm-db.json        base de cartas (com nomes TCG e PT), duelistas e drops
  data/art-prints.json   impressões com/sem a arte do FM
  data.ts                tipos, índices, rótulos em PT, posição na pasta, busca
  storage.ts             localStorage + cliente da API
  useAppState.ts         estado da coleção, ações e sincronização
  components/            CollectionView (grade e pasta), CardModal, MypView (comprar:
                         todas as lojas / uma loja), BackupMenu, ConfirmDialog
  myp/
    scanner.ts           script que roda na página da loja da MYP
    prefs.ts             filtros de estado, ranking de raridade e ordenação
    artKey.ts            identificação da impressão e checagem da arte
server/
  index.ts               API (GET/PUT /api/state) e, em produção, o front buildado
  repositories/          StateRepository + drivers file, mongo e memory
scripts/
  fetch-fm-db.ts         extração da base do FM DB + nomes TCG e PT
  fetch-art-prints.ts    mapa de impressões com a arte do FM
```

## Próximos passos

- Extensão do Chrome para o crawler: colar só a URL da loja, sem precisar do console.
- Adicionar ao carrinho da MYP direto do app.
- Autenticação na API, para poder hospedar.

## Créditos

- Base de cartas e drops: [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev).
- Nomes do TCG, nomes em português e artes: [YGOPRODeck](https://ygoprodeck.com).
- Impressões por carta: [Yugipedia](https://yugipedia.com).
- Yu-Gi-Oh! é marca da Konami. Projeto pessoal, sem fins comerciais e sem afiliação com a Konami nem com a MYP Cards.
