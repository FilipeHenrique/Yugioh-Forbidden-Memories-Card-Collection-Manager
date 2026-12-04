# FM Collection

Gerenciador de coleção para as **722 cartas do Yu-Gi-Oh! Forbidden Memories**. Você marca o que tem, vê onde cada carta fica na sua pasta e encontra nas lojas da [MYP Cards](https://mypcards.com) o que ainda falta, com a arte certa.

![Coleção](docs/screenshots/collection.webp)

## Funcionalidades

### Navegação
À esquerda fica uma barra com a logo, as abas **Coleção** e **Comprar**, o progresso da coleção e, embaixo, o status de salvamento e Exportar/Importar. Ela recolhe para uma faixa só com ícones, em que o progresso vira um anel, e a escolha fica salva.

### Coleção
- **As 722 cartas do FM**, com imagem, número, tipo, atributo, nível, ATK/DEF e guardian stars.
- **Adicionar e remover:** clique na carta para adicioná-la à coleção, e clique de novo para remover. As que você tem ficam acesas e as que faltam, em cinza.
- **Desfazer:** cada clique mostra um aviso com **Desfazer** por alguns segundos (<kbd>Ctrl+Z</kbd> também desfaz). Cliques seguidos viram um aviso só, como "3 adicionadas · 1 removida", e o Desfazer volta todos de uma vez.
- **Detalhes:** o ícone **⤢**, que aparece ao passar o mouse, abre a carta. Na grade, o nome da carta também abre.
- **★ Quero** marca as cartas que têm prioridade de compra.
- **Cópias:** você registra quantas tem de cada carta, e o selo ×2 aparece na imagem.
- **Backup:** Exportar/Importar a coleção em JSON. Antes de substituir, o app compara o que você tem hoje com o que vem no arquivo.

### Barra do topo
- **Ir para carta:** digite parte do nome (do FM, do TCG ou em português, sem diferenciar acento) ou o número. O campo não filtra: ele leva até a carta e a destaca, e na pasta folheia direto até ela. <kbd>↓</kbd>/<kbd>Enter</kbd> vão para a próxima, <kbd>↑</kbd>/<kbd>Shift+Enter</kbd> para a anterior, e <kbd>/</kbd> foca o campo.
- **Grade / Pasta:** troca a visualização. Com a pasta aberta, o botão também escolhe o formato da página.
- **Todas / Tenho / Faltam / ★:** cada botão mostra a contagem, considerando os filtros ativos.

### Filtros
Os filtros ficam numa **barra à direita** que recolhe. Recolhida, sobra uma faixa com o ícone, o número de filtros ativos e um × para limpar.

- **Ordenação** por nº, nome, ATK, DEF ou nível. Na pasta, a ordem é sempre por número.
- **Filtros em chips com ícone e contagem:** categoria, tipo de monstro, atributo, guardian star, faixa de nível, ATK mínimo e se a carta existe no TCG. Os rótulos estão em português (Dragão, Trevas, Sol…).
- **Vários valores por filtro:** categoria, tipo, atributo e guardian star aceitam várias opções. Dentro de um filtro vale qualquer uma delas (Dragão **ou** Trovão); entre filtros diferentes, valem todos.
- **Opções sem resultado ficam desativadas:** uma opção que zeraria o resultado aparece apagada. Escolher só magia ou armadilha desliga os filtros que valem apenas para monstros.
- **Adicionar/Remover filtradas** de uma vez, útil no cadastro inicial (pede confirmação).

![Filtros: dragões e trovões que faltam, por ATK](docs/screenshots/filters.webp)

### Pasta
Cada carta tem um lugar na sua pasta (frente e verso, em ordem de número): a folha, a página e a casa. Na grade, isso aparece num selo compacto, como `F3v · p5` com um mini-grid marcando a casa. No detalhe da carta, aparece por extenso.

A visualização **Pasta** mostra a coleção como um fichário aberto, uma abertura por vez: o verso de uma folha à esquerda e a frente da próxima à direita, com quantas cartas de cada página você já tem.
- Folheie com as setas ao lado das páginas ou <kbd>←</kbd> <kbd>→</kbd>. O botão **«** volta ao início.
- Embaixo, digite o número da página e aperte <kbd>Enter</kbd> para ir direto.
- **Formato da página:** clique em **Pasta · 9 ▾** para escolher 4, 9, 12 ou 16 cartas por página. A escolha fica salva com a coleção.

![Visualização em pasta](docs/screenshots/binder.webp)

![Formato da página](docs/screenshots/binder-format.webp)

Com filtros ativos, a pasta é montada **só com as cartas filtradas**, em ordem de número. Essas páginas não são as da sua pasta física; passe o mouse numa carta para ver onde ela fica de verdade.

![Pasta montada com o filtro](docs/screenshots/binder-filtered.webp)

### Detalhes da carta
Mostra os atributos, o password, a descrição e o nome oficial no TCG e em português. Também mostra a posição na pasta, a quantidade e um link para buscar a carta na MYP.

![Detalhes da carta](docs/screenshots/card-detail.webp)

## Comprar na MYP
A aba **Comprar** tem dois modos.

### Todas as lojas
Gera a lista do que falta, ou só das ★, no formato do "comprar por lista" da MYP: `1 Dark Magician`, uma carta por linha. Como a MYP aceita até 100 cartas por vez, a lista vem dividida em partes. Clique numa parte para copiar só ela; um aviso confirma, por exemplo "Parte 2 copiada (100 cartas)".

Esse modo é rápido, mas a busca da MYP é só pelo nome e pode trazer arte alternativa. As cartas que só existem no FM ficam de fora, e o app mostra quais são.

Se você já selecionou anúncios numa loja (em **Uma loja**), essas cartas saem da lista: em "Descontar o que vou pegar em", cada loja com seleção aparece como um chip ligado. Assim dá para pegar a maior parte numa loja da cidade e mandar só o resto para o "comprar por lista".

![Todas as lojas](docs/screenshots/buy-all.webp)

### Uma loja
Procura cada carta que falta numa loja específica e mostra só os anúncios com **a arte do FM** (veja [Artes](#artes)).

- **Filtros numa barra só:** estado aceito (M, NM, SP, MP, HP, DM), prioridade (mais barato ou maior raridade), preço máximo e "só arte confirmada". Mudar os filtros não exige escanear de novo.
- **Tabela:** ordenável por qualquer coluna, com o nome em português e o lugar da carta na pasta. "● arte do FM" indica que a impressão foi confirmada. "● arte não verificada" aparece quando a carta tem várias artes e não deu para confirmar qual é a desta impressão.
- **Carrinho no rodapé:** selecione os anúncios (o checkbox do cabeçalho pega todos). A seleção fica salva por loja. Dá para copiar como lista da MYP ou com o link de cada anúncio, ou clicar em **Adicionar ao carrinho da MYP** (veja abaixo).
- **Lojas em chips:** cada loja escaneada vira um chip no topo, com a idade do scan.

![Uma loja](docs/screenshots/buy-store.webp)

#### Escanear lojas
A MYP fica atrás do Cloudflare, e o navegador não deixa um site ler páginas de outro (CORS). Por isso a busca roda **dentro da aba da própria loja**, como se você estivesse navegando. Cada scan leva uns 15 minutos, não trava o app, e dá para rodar **várias lojas ao mesmo tempo**:

1. Em **Uma loja → Escanear loja**, digite o nome ou o link da loja e clique em **Copiar script**. A loja entra na lista de pendentes.
2. Abra a loja na MYP, aperte <kbd>F12</kbd> → Console, cole o script e aperte Enter. Se o Chrome pedir, digite `allow pasting` antes. Um painel mostra o progresso. Enquanto isso, você pode usar o app normalmente ou fechá-lo: os pendentes ficam salvos.
3. No fim, clique em **Copiar resultado** no painel, volte ao app e clique em **Colar resultado** na linha da loja. Antes de importar, o modal mostra o resumo do que foi colado: anúncios, cartas, artes descartadas e erros. Ele também reconhece se o resultado é de outra loja pendente.

![Colar resultado](docs/screenshots/buy-paste.webp)

Se a MYP responder "too many requests", o script **não pula a carta**. Ele pausa (15 s, depois 30 s, 1 min… até 5 min), repete a mesma busca e passa a ir mais devagar. Buscas que falham por outro motivo são repetidas algumas vezes; se ainda assim falharem, aparecem listadas no fim e no resumo do modal.

#### Adicionar ao carrinho da MYP
Depois de colar o resultado e selecionar os anúncios, **Adicionar ao carrinho da MYP** copia um segundo script. Cole no console (<kbd>F12</kbd>) de qualquer página da MYP, **logado na sua conta**: ele adiciona os anúncios selecionados ao carrinho, um por vez e com intervalo, usando a mesma chamada do botão "Comprar" da MYP. No fim, mostra quantos entraram, o total do carrinho e o que não entrou com o motivo (ex.: sem estoque), com um botão para abrir o carrinho.

## Rodando

Requer Node.js 22.18+, porque os scripts são TypeScript executado direto pelo Node.

```bash
npm install
npm run fetch-data   # baixa as imagens das cartas e os ícones (só na primeira vez)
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
| `npm run fetch-data` | Regenera `src/data/fm-db.json` e baixa as imagens e os ícones |
| `npm run fetch-icons` | Baixa só os ícones dos filtros para `public/icons` |
| `npm run fetch-art` | Regenera `src/data/art-prints.json` (requer as imagens) |
| `npm run screenshots` | Refaz os prints do README numa instância isolada (API em memória) |

## Onde a coleção é salva

A API em [`server/`](server/index.ts) não depende de nenhum banco específico: ela só conhece a interface `StateRepository` ([`server/repositories/types.ts`](server/repositories/types.ts)). O banco é escolhido pela variável `STORAGE_DRIVER`:

| Driver | O que faz | Configuração |
| --- | --- | --- |
| `file` (padrão) | JSON local, sem dependências | `DATA_FILE` (padrão `data/state.json`) |
| `mongo` | MongoDB / Atlas | `MONGODB_URI`, `MONGODB_DB`; o driver `mongodb` é dependência opcional |
| `memory` | Só em memória, para testes | — |

Para usar outro banco, crie um arquivo em `server/repositories/` que implemente `get`, `put` e `close`, e registre-o em `DRIVERS`, em [`server/repositories/index.ts`](server/repositories/index.ts).

As credenciais ficam só no servidor, nunca no navegador. Copie `.env.example` para `.env.local` (dev) ou `.env.production` (prod); os dois estão no `.gitignore`.

O `localStorage` funciona como cache. Sem a API, o rodapé da barra lateral mostra "⚠ só local" e o app segue funcionando no navegador. Na primeira conexão com um banco vazio, o app envia para ele a coleção que já estava no navegador.

A API ainda não tem login. Não a exponha publicamente sem colocar autenticação na frente.

## Dados

`src/data/fm-db.json` vem no repositório e é gerado por [`scripts/fetch-fm-db.ts`](scripts/fetch-fm-db.ts) a partir do [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev). Esse site embute a base num bundle JS; o script acha o trecho certo, extrai cartas, duelistas e taxas de drop e grava tudo em JSON.

Os nomes oficiais vêm da API do [YGOPRODeck](https://ygoprodeck.com/api-guide/). O cruzamento é feito pelo password e, se não achar, pelo nome normalizado:
- **TCG (inglês),** que é o que a MYP usa: 706 das 722 cartas. As 16 restantes são, na maioria, rituais que só existem no FM.
- **Português:** 627 cartas. As outras nunca tiveram impressão em português.

As imagens das cartas e os ícones dos filtros não ficam no repositório. O `npm run fetch-data` baixa as cartas para `public/cards/` e os ícones para `public/icons/`: os de tipo vêm do FM DB e os de atributo, do YGOPRODeck. As guardian stars usam os símbolos astronômicos. Com `--lang na|fr|de|it|es` dá para usar as imagens de outras versões do jogo.

## Artes

A MYP anuncia arte alternativa com o mesmo nome da carta: o RA04-EN106 do Dark Magician aparece só como "Dark Magician". Então o nome não basta. Além disso, o FM usa as artes **originais do OCG**, que nem sempre são as "clássicas" do TCG; o Dark Magician e o Blue-Eyes do LOB, por exemplo, têm artes diferentes das do FM.

Só 27 cartas do FM têm mais de uma arte no TCG; para as outras, qualquer impressão serve. Para essas 27, [`scripts/fetch-art-prints.ts`](scripts/fetch-art-prints.ts) gera `src/data/art-prints.json`:

1. As artes conhecidas da carta vêm do YGOPRODeck.
2. A arte do FM é a mais parecida com a imagem da carta no FM. Quando a imagem não decide (as 8 artes do Blue-Eyes são parecidas demais), o password da carta desempata.
3. Cada impressão listada na galeria da carta no [Yugipedia](https://yugipedia.com) (só EN/PT) é comparada por hash perceptual com as artes conhecidas. Um empate técnico vira "inconclusivo", em vez de um chute.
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
  App.tsx                layout: barra lateral + abas
  components/
    CollectionView.tsx   grade, pasta, barra do topo e filtros
    MypView.tsx          comprar: todas as lojas / uma loja, scans e carrinho
    CardModal.tsx        detalhes da carta
    BackupMenu.tsx       exportar/importar
    ConfirmDialog.tsx    modal de confirmação
    Toast.tsx            avisos curtos ("copiado")
  myp/
    scanner.ts           script que roda na página da loja da MYP (scan)
    cartScript.ts        script que põe a seleção no carrinho da MYP
    prefs.ts             filtros de estado, ranking de raridade e ordenação
    artKey.ts            identificação da impressão e checagem da arte
server/
  index.ts               API (GET/PUT /api/state) e, em produção, o front buildado
  repositories/          StateRepository + drivers file, mongo e memory
scripts/
  fetch-fm-db.ts         extração da base do FM DB, nomes TCG/PT e ícones
  fetch-art-prints.ts    mapa de impressões com a arte do FM
  screenshots.mjs        prints do README (instância isolada + navegador headless)
  fixtures/              scan de exemplo usado nos prints
.claude/skills/          skill "atualizar-readme" (rodar antes de commit/push)
```

## Próximos passos

- Extensão do Chrome para o crawler: colar só a URL da loja, sem precisar do console.
- Autenticação na API, para poder hospedar.

## Créditos

- Base de cartas e drops: [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev).
- Nomes do TCG, nomes em português, artes e ícones de atributo: [YGOPRODeck](https://ygoprodeck.com).
- Ícones de tipo: [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev).
- Impressões por carta: [Yugipedia](https://yugipedia.com).
- Yu-Gi-Oh! e a arte da logo são da Konami. Projeto pessoal, sem fins comerciais e sem afiliação com a Konami nem com a MYP Cards.
