# FM Collection: detalhes

O [README](../README.md) apresenta o app. Aqui ficam os detalhes de cada tela, como rodar e como o projeto funciona por dentro.

## Funcionalidades

### Navegação
À esquerda fica uma barra com a logo, as abas **Coleção** e **Comprar** (e **Configurações**, no desktop), o progresso da coleção e, embaixo, o status de salvamento e Exportar/Importar. Ela recolhe para uma faixa só com ícones, em que o progresso vira um anel, e a escolha fica salva.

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
- **Filtros em chips com ícone e contagem:** categoria, tipo de monstro, atributo, guardian star, faixa de nível, ATK mínimo, se a carta existe no TCG (**Sim**, **Com outro nome**, **Só no Japão** ou **Só no FM**) e a **coleção** em que ela saiu pela primeira vez em inglês (Legend of Blue Eyes, Metal Raiders…; as reimpressões não contam). Os rótulos estão em português (Dragão, Trevas, Sol…).
- **Vários valores por filtro:** categoria, tipo, atributo e guardian star aceitam várias opções. Dentro de um filtro vale qualquer uma delas (Dragão **ou** Trovão); entre filtros diferentes, valem todos.
- **Opções sem resultado ficam desativadas:** uma opção que zeraria o resultado aparece apagada. Escolher só magia ou armadilha desliga os filtros que valem apenas para monstros.
- **Adicionar/Remover filtradas** de uma vez, útil no cadastro inicial (pede confirmação).

![Filtros: dragões e trovões que faltam, por ATK](screenshots/filters.webp)

### Artes censuradas
O TCG alterou a arte de 55 cartas do FM: auréolas, sangue, armas, símbolos e roupas. Na grade, elas têm o selo **◐**. A visualização **Censuradas**, ao lado de **Grade** e **Pasta**, mostra a comparação de todas: arraste a barra para ver a arte original e a alterada. Cada carta diz o que mudou, qual das duas o FM usa e se a original existe em inglês, com o código a procurar. **Diferente da do FM** deixa só as que pedem cuidado na compra. Essa tela é só para consulta: as que você tem aparecem com borda verde, e adicionar ou remover é na grade ou na pasta.

- **Todas:** as 55. A maioria já aparece alterada no FM em inglês, então a carta do TCG é igual à do jogo.
- **Diferente da do FM:** as 12 em que o FM manteve a original. Em 7 delas a original saiu nas primeiras impressões; nas outras 5, nunca em inglês.

![Artes censuradas, antes e depois](screenshots/censored.webp)

### Pasta
Cada carta tem um lugar na sua pasta (frente e verso, em ordem de número): a folha, a página e a casa. Na grade, isso aparece num selo compacto, como `F3v · p5` com um mini-grid marcando a casa. No detalhe da carta, aparece por extenso.

A visualização **Pasta** mostra a coleção como um fichário aberto, uma abertura por vez: o verso de uma folha à esquerda e a frente da próxima à direita, com quantas cartas de cada página você já tem.
- Folheie com as setas ao lado das páginas ou <kbd>←</kbd> <kbd>→</kbd>. O botão **«** volta ao início.
- Embaixo, digite o número da página e aperte <kbd>Enter</kbd> para ir direto.
- **Formato da página:** clique em **Pasta · 9 ▾** para escolher 4, 9, 12 ou 16 cartas por página. A escolha fica salva com a coleção.

![Visualização em pasta](screenshots/binder.webp)

![Formato da página](screenshots/binder-format.webp)

Com filtros ativos, a pasta é montada **só com as cartas filtradas**, em ordem de número. Essas páginas não são as da sua pasta física; passe o mouse numa carta para ver onde ela fica de verdade.

![Pasta montada com o filtro](screenshots/binder-filtered.webp)

### Detalhes da carta
Mostra os atributos, o password, a descrição e o nome oficial no TCG e em português. Também mostra a posição na pasta, a quantidade e um link para buscar a carta na MYP.

Para as cartas do TCG, traz a **primeira impressão**: booster, deck ou promo em que ela saiu, com imagem, código, raridade e data. Com a carta aberta, as setas da tela ou do teclado (← →) passam para a anterior ou a próxima, na ordem da grade ou da pasta e só entre as filtradas; no celular, deslize para o lado. Ao fechar, a tela vai até a última carta vista.

![Detalhes da carta](screenshots/card-detail.webp)

## Comprar na MYP
A aba **Comprar** tem dois modos.

### Melhores lojas
Procura na busca geral da MYP as cartas que faltam (ou só as ★) e mostra o **ranking das lojas** que têm mais delas, com o custo de cada uma. Clique no título de uma coluna (loja, cartas, custo, média por carta ou custo-benefício) para ordenar. O **custo-benefício** é quanto sai cada carta com o frete dividido entre elas, (custo + frete) ÷ cartas: favorece quem tem muitas cartas a bom preço. O frete por loja é uma estimativa que você ajusta (começa em R$ 20). Clique numa loja para ver a lista dela, como em **Uma loja**. **Montar carrinho perfeito** combina várias lojas para levar o máximo de cartas dentro dos limites que você preencher (total com frete, preço por carta, número de lojas), no empate pela compra mais barata, e põe tudo no carrinho da MYP com um script só. Os anúncios encontrados também podem ir para o carrinho.

- **Só no desktop a busca é automática:** ela roda numa janela escondida da MYP, sem abrir o navegador, e leva em média 6 a 8 s por carta (o formulário mostra a estimativa antes). Na web, **Copiar script** gera um script para colar no console da MYP e **Colar resultado** traz o resultado de volta.
- **Acompanhar:** o painel mostra a imagem da carta que está sendo buscada, o que está sendo lido agora, as últimas cartas prontas com o menor preço achado, quantas faltam, o tempo restante e há quanto tempo está rodando; o menu lateral mostra a % ao lado de **Comprar**. Dá para **Pausar** e **Continuar**, ou **Parar e guardar** o que já foi encontrado.
- **Não perde o progresso:** a busca é salva no banco a cada 30 s. Se o app fechar no meio, ao abrir de novo aparece **Continuar de onde parou**.
- **Bloqueio e erros:** se a MYP pedir para ir mais devagar, a busca pausa e repete a mesma carta, cada vez com mais intervalo. Se 3 cartas seguidas falharem, ela espera 10 minutos antes de seguir. As cartas que deram erro são tentadas de novo no fim; as que ainda falharem aparecem com **Tentar de novo só essas**.
- **Idioma:** a busca só guarda ofertas nos idiomas marcados. A mesma edição mistura idiomas na MYP, então a busca usa o filtro do site para ver primeiro os que você quer. Para incluir outro idioma, marque e busque de novo.
- **Buscas anteriores:** **Buscar de novo** guarda a busca atual na lista de buscas anteriores (até 5). **Usar esta** volta para uma delas; dá para apagar uma ou várias de uma vez.
- Para não demorar demais, cada edição de carta traz só as ~20 ofertas mais baratas da MYP: abrir as outras páginas de ofertas aciona a verificação do Cloudflare. São até 6 edições por carta: as 2 mais baratas e as que têm mais unidades à venda.

![Melhores lojas](screenshots/buy-best.webp)

### Uma loja
Procura cada carta que falta numa loja específica e mostra só os anúncios com **a arte do FM** (veja [Artes](#artes)).

- **Filtros numa barra só:** estado aceito (M, NM, SP, MP, HP, DM), idioma (com bandeira; começa em português e inglês, e nenhum marcado aceita todos), prioridade (mais barato ou maior raridade), "esconder acima de R$" (tira da lista as cartas mais caras) e "só arte confirmada". Mudar os filtros não exige escanear de novo.
- **Tabela:** ordenável por qualquer coluna, com o nome em português e o lugar da carta na pasta. "● arte do FM" indica que a impressão foi confirmada. "● arte não verificada" aparece quando a carta tem várias artes e não deu para confirmar qual é a desta impressão.
- **Carrinho no rodapé:** selecione os anúncios (o checkbox do cabeçalho pega todos). A seleção fica salva por loja. Dá para copiar como lista da MYP ou com o link de cada anúncio, ou clicar em **Adicionar ao carrinho da MYP** (veja abaixo).
- **Menor na MYP:** o menor preço de cada carta em qualquer loja, por estado (NM, SP, MP…), só com a arte do FM e nos idiomas marcados. Em verde, os mais baratos que o anúncio desta loja. Passe o mouse para ver a loja e a edição, ou clique para abrir a página na MYP. Clicar no título da coluna ordena pelo que mais economiza nos estados aceitos. Os preços vêm da última busca de **Melhores lojas**, e a idade dela aparece em cima da tabela; sem essa busca, a coluna não aparece.
- **Só as selecionadas:** mostra só o que vai para o carrinho, inclusive anúncios que os filtros atuais esconderiam.
- **Montar carrinho:** três limites opcionais, que valem juntos, e o botão **Selecionar cartas**:
  - **Total até R$:** quanto gastar na loja, sem frete. O rodapé mostra quanto sobra ou quanto passou.
  - **Cartas até R$:** não seleciona cartas mais caras que isso; elas continuam na lista.
  - **Até R$ a mais que a MYP:** quanto você aceita pagar, em cada carta, acima do menor preço dela na MYP, nos estados e idiomas marcados (0 = só pelo menor preço). Precisa de uma busca de **Melhores lojas**; carta sem preço para comparar fica de fora. O `+R$ 0,50` embaixo do preço mostra a diferença de cada anúncio, em vermelho quando passa do limite.

  O app marca o máximo de cartas dentro dos limites: primeiro as ★, depois as mais baratas. Cada clique refaz a seleção do zero com os limites atuais, inclusive o que foi marcado à mão, e o aviso tem **Desfazer**. **Limpar** esvazia os limites e a seleção. Para ajustar à mão, marque ou desmarque depois. Os valores ficam salvos e valem para todas as lojas, também em **Melhores lojas**.
- **Lojas em chips:** cada loja escaneada vira um chip no topo, com a idade do scan.

![Uma loja](screenshots/buy-store.webp)

#### Escanear lojas
A MYP fica atrás do Cloudflare, e o navegador não deixa um site ler páginas de outro (CORS). Por isso a busca roda **dentro da aba da própria loja**, como se você estivesse navegando. Cada scan leva uns 15 minutos, não trava o app, e dá para rodar **várias lojas ao mesmo tempo**:

1. Em **Uma loja → Escanear loja**, digite o nome ou o link da loja e clique em **Copiar script**. A loja entra na lista de pendentes.
2. Abra a loja na MYP, aperte <kbd>F12</kbd> → Console, cole o script e aperte Enter. Se o Chrome pedir, digite `allow pasting` antes. Um painel mostra o progresso. Enquanto isso, você pode usar o app normalmente ou fechá-lo: os pendentes ficam salvos.
3. No fim, clique em **Copiar resultado** no painel, volte ao app e clique em **Colar resultado** na linha da loja. Antes de importar, o modal mostra o resumo do que foi colado: anúncios, cartas, artes descartadas e erros. Ele também reconhece se o resultado é de outra loja pendente.

![Colar resultado](screenshots/buy-paste.webp)

Se a MYP responder "too many requests", o script **não pula a carta**. Ele pausa (15 s, depois 30 s, 1 min… até 5 min), repete a mesma busca e passa a ir mais devagar. Buscas que falham por outro motivo são repetidas algumas vezes; se ainda assim falharem, aparecem listadas no fim e no resumo do modal.

#### Adicionar ao carrinho da MYP
Depois de colar o resultado e selecionar os anúncios, **Adicionar ao carrinho da MYP** copia um segundo script. Cole no console (<kbd>F12</kbd>) de qualquer página da MYP, **logado na sua conta**: ele adiciona os anúncios selecionados ao carrinho, um por vez e com intervalo, usando a mesma chamada do botão "Comprar" da MYP. No fim, mostra quantos entraram, o total do carrinho e o que não entrou com o motivo (ex.: sem estoque), com um botão para abrir o carrinho.

## Versão desktop

O app desktop (Electron) abre a mesma interface numa janela própria, sem precisar rodar servidor, abrir o navegador nem ter o Node instalado. Ele traz a aba **Configurações**, que só existe nele:

- **Onde salvar a coleção:** **Neste computador** (padrão, um arquivo na pasta do app, sem conta nem internet) ou **MongoDB** (ex.: Atlas), para usar a mesma coleção em vários computadores e na versão web.
- Para o Mongo, cole a connection string e o nome do banco. **Testar conexão** confere antes; **Salvar** só grava a configuração se conectar. A connection string fica guardada **criptografada pelo sistema** (DPAPI no Windows) e nunca volta inteira para a tela.
- Ao trocar, se o banco novo já tiver uma coleção, ela passa a ser a usada; se estiver vazio, a coleção atual é enviada para ele.
- Se o banco não responder ao abrir o app (sem internet, IP não liberado no Atlas), o rodapé mostra "⚠ só local" e a tela explica o motivo.
- Configurações e o arquivo da coleção ficam em `%APPDATA%\FM Collection` (**Abrir pasta** leva até lá). Reinstalar ou atualizar não apaga nada.

![Configurações do desktop](screenshots/desktop-settings.webp)

Links externos (MYP, Yugipedia) abrem no navegador padrão. A busca de **Melhores lojas** roda sozinha numa janela escondida da MYP (se o Cloudflare pedir verificação, a janela aparece para você resolver). Os scripts de scan de uma loja e de carrinho continuam rodando no navegador, na página da MYP, como na versão web.

**Instalador:** `npm run desktop:dist` gera em `apps/desktop/release/` o `FM Collection Setup <versão>.exe` (instalador com atalhos e desinstalação) e o `FM Collection <versão>.exe` (portátil, abre direto). Os dois já trazem as imagens das cartas e o driver do Mongo. O instalador não é assinado: na primeira vez o Windows mostra "O Windows protegeu o computador" → **Mais informações → Executar assim mesmo**. A versão vem do `version` em `apps/desktop/package.json`.

Por dentro, o desktop usa o build da web (`apps/web/dist`) e a API de [`@fm/api`](../packages/api/src/index.ts): ela roda numa porta local aleatória, protegida por um token, e a janela abre `fm://app/`, um protocolo próprio que repassa as chamadas para ela. Assim a origem da página é sempre a mesma e o front não muda nada. A variável `FM_USER_DATA` troca a pasta de dados (usada nos testes e nos prints).

## Rodando

O repositório é um monorepo com **npm workspaces**: um `npm install` na raiz instala tudo. Requer Node.js 22.18+, porque os scripts e o servidor são TypeScript executado direto pelo Node.

```bash
npm install

# versão web
npm run server         # API que salva a coleção (opcional; sem ela, salva só no navegador)
npm run dev            # http://localhost:5173

# versão desktop
npm run desktop        # builda a web e abre o app
npm run desktop:dist   # instalador e .exe portátil em apps/desktop/release/
```

| Comando (na raiz) | O que faz |
| --- | --- |
| `npm run dev` | Front da web em modo de desenvolvimento |
| `npm run server` | API da web (lê `apps/web/.env.local`) |
| `npm start` | Web em produção: API + front buildado (lê `apps/web/.env.production`) |
| `npm run build` | Typecheck + build do front em `apps/web/dist/` |
| `npm run typecheck` | Typecheck de todos os pacotes |
| `npm run fetch-data` | Regenera a base de cartas e baixa de novo as imagens e os ícones. Não é preciso para rodar o app: já vêm no repositório |
| `npm run desktop` | Builda a web e abre o app desktop |
| `npm run desktop:dist` | Gera o instalador e o portátil do desktop |
| `npm run screenshots` | Refaz todos os prints do README (web e desktop), sem tocar nos seus dados |

Comandos de um pacote só rodam com `-w`, por exemplo `npm run fetch-art -w @fm/web`:

| Pacote | Comandos além dos acima |
| --- | --- |
| `@fm/web` | `fetch-icons` (só os ícones), `fetch-art` (regenera `art-prints.json`), `fetch-history` (regenera `first-prints.json`), `preview`, `screenshots` (só os prints da web) |
| `@fm/desktop` | `start` (abre com o build da web que já existe), `dist:dir` (só a pasta do app, sem instalador), `screenshots` (só o print das Configurações) |

## Onde a coleção é salva

Na versão desktop, isso é escolhido na tela de Configurações (veja acima). Na web, o servidor ([`apps/web/server.ts`](../apps/web/server.ts)) usa o pacote [`@fm/api`](../packages/api/src/index.ts), o mesmo do desktop, que não depende de nenhum banco específico: ele só conhece a interface `StateRepository` ([`packages/api/src/repositories/types.ts`](../packages/api/src/repositories/types.ts)). O banco é escolhido pela variável `STORAGE_DRIVER`:

| Driver | O que faz | Configuração |
| --- | --- | --- |
| `file` (padrão) | JSON local, sem dependências | `DATA_FILE` (padrão `data/state.json`) |
| `mongo` | MongoDB / Atlas | `MONGODB_URI`, `MONGODB_DB`; o driver `mongodb` é dependência opcional |
| `memory` | Só em memória, para testes | — |

Para usar outro banco, crie um arquivo em `packages/api/src/repositories/` que implemente `get`, `put` e `close`, e registre-o em `DRIVERS`, em [`packages/api/src/repositories/index.ts`](../packages/api/src/repositories/index.ts). Ele passa a valer na web e no desktop.

As credenciais ficam só no servidor, nunca no navegador. Copie `apps/web/.env.example` para `apps/web/.env.local` (dev) ou `apps/web/.env.production` (prod); os dois estão no `.gitignore`.

O `localStorage` funciona como cache. Sem a API, o rodapé da barra lateral mostra "⚠ só local" e o app segue funcionando no navegador. Na primeira conexão com um banco vazio, o app envia para ele a coleção que já estava no navegador.

A API ainda não tem login. Não a exponha publicamente sem colocar autenticação na frente.

## Dados

`web/src/data/fm-db.json` vem no repositório e é gerado por [`apps/web/scripts/fetch-fm-db.ts`](../apps/web/scripts/fetch-fm-db.ts) a partir do [Yu-Gi-Oh! FM DB](https://yugioh-fm-db.pages.dev). Esse site embute a base num bundle JS; o script acha o trecho certo, extrai cartas, duelistas e taxas de drop e grava tudo em JSON.

Os nomes oficiais vêm da API do [YGOPRODeck](https://ygoprodeck.com/api-guide/). O cruzamento é feito pelo password e, se não achar, pelo nome normalizado:
- **TCG (inglês),** que é o que a MYP usa: 556 das 722 cartas. Outras 151 só saíram no Japão: têm nome em inglês no YGOPRODeck (`ocgName`), mas nenhuma impressão no TCG, e por isso ficam fora das buscas na MYP. As 15 restantes são, na maioria, rituais que só existem no FM. 27 cartas saíram no TCG com outro nome (Oscillo Hero #2 é Wattkid, Cursebreaker é De-Spell, Dark Magic Ritual é Black Magic Ritual). Todas as buscas na MYP usam o nome do TCG, o detalhe da carta avisa quando ele é outro, e o filtro **Existe no TCG → Com outro nome** lista essas cartas. As que têm password diferente no FM são ligadas à mão em `TCG_OVERRIDES`, no `fetch-fm-db.ts`. E o contrário também acontece: a Puppet Ritual do TCG é outra carta, um suporte de "Gimmick Puppet", então ela fica marcada como só do FM em `TCG_NOT_SAME`, senão a busca na MYP traria a carta errada.
- **Português:** 628 cartas. As outras nunca tiveram impressão em português.

A primeira impressão vem de [`apps/web/scripts/fetch-tcg-history.ts`](../apps/web/scripts/fetch-tcg-history.ts), que gera `first-prints.json`: a impressão mais antiga de cada carta nas datas do YGOPRODeck, sem contar amostras promocionais anteriores ao lançamento do TCG (08/03/2002). As imagens dos produtos e as artes censuradas vêm do Yugipedia, para `apps/web/public/sets/` e `apps/web/public/art/`.

As imagens das cartas, dos boosters, das artes e os ícones dos filtros ficam no repositório (~15 MB), para o app não depender de os sites de origem continuarem no ar. Para atualizar, o `npm run fetch-data` baixa as cartas para `apps/web/public/cards/` e os ícones para `apps/web/public/icons/`: os de tipo vêm do FM DB e os de atributo, do YGOPRODeck. As guardian stars usam os símbolos astronômicos. Com `--lang na|fr|de|it|es` dá para usar as imagens de outras versões do jogo.

## Artes

A MYP anuncia arte alternativa com o mesmo nome da carta: o RA04-EN106 do Dark Magician aparece só como "Dark Magician". Então o nome não basta. Além disso, a arte do FM nem sempre é a "clássica" do TCG; o Dark Magician e o Blue-Eyes do LOB, por exemplo, têm artes diferentes das do FM.

Só 27 cartas do FM têm artes alternativas no TCG; para as outras, qualquer impressão serve, fora as censuradas (abaixo). Para essas 27, [`apps/web/scripts/fetch-art-prints.ts`](../apps/web/scripts/fetch-art-prints.ts) gera `apps/web/src/data/art-prints.json`:

1. As artes conhecidas da carta vêm do YGOPRODeck.
2. A arte do FM é a mais parecida com a imagem da carta no FM. Quando a imagem não decide (as 8 artes do Blue-Eyes são parecidas demais), o password da carta desempata.
3. Cada impressão listada na galeria da carta no [Yugipedia](https://yugipedia.com) (só EN/PT) é comparada por hash perceptual com as artes conhecidas. Um empate técnico vira "inconclusivo", em vez de um chute.
4. O resultado é um mapa `set-número | variante | raridade → arte do FM?`. A raridade entra porque, numa mesma impressão, a arte pode mudar com ela.

Na loja, o id do produto na MYP (`yugioh_ra04-en106aa4`) e a raridade do anúncio identificam a impressão nesse mapa ([`apps/web/src/myp/artKey.ts`](../apps/web/src/myp/artKey.ts)). Nenhuma imagem da MYP é baixada. As reimpressões de 25 anos têm o mesmo código da edição antiga e são separadas pelo `-25` do id (`yugioh_srl-25-en013`).

As **censuradas** ficam em [`apps/web/src/data/censored.ts`](../apps/web/src/data/censored.ts), mantido à mão e conferido nas imagens das impressões. Quando o FM usa a arte original e o TCG tem as duas, a reimpressão alterada conta como arte diferente. Quando o mesmo código saiu com as duas (SRL-013, por exemplo), a impressão fica como inconclusiva: olhe a foto do anúncio. Quando a original nunca saiu em inglês, nada é escondido, porque não há outra para comprar.

As chamadas ao Yugipedia ficam em cache em `apps/web/.cache/art` e respeitam o limite de requisições do site.

## Estrutura

```
apps/
  web/                       app do navegador
    src/
      data/fm-db.json        base de cartas (com nomes TCG e PT), duelistas e drops
      data/art-prints.json   impressões com/sem a arte do FM
      data/first-prints.json primeira impressão de cada carta no TCG e os sets
      data/censored.ts       cartas censuradas: o que mudou e em que impressões
      data.ts                tipos, índices, rótulos em PT, posição na pasta, busca
      storage.ts             localStorage + cliente da API
      useAppState.ts         estado da coleção, ações e sincronização
      desktop.ts             ponte com o app desktop (só existe dentro dele)
      App.tsx                layout: barra lateral + abas
      components/
        CollectionView.tsx   grade, pasta, barra do topo e filtros
        MypView.tsx          comprar: todas as lojas / uma loja, scans e carrinho
        BestStores.tsx       comprar: melhores lojas (busca geral, ranking, histórico)
        SettingsView.tsx     configurações (só no desktop)
        CardModal.tsx        detalhes da carta
        ArtCompare.tsx       antes e depois das artes censuradas
        Flag.tsx             bandeiras dos idiomas
        BackupMenu.tsx       exportar/importar
        ConfirmDialog.tsx    modal de confirmação
        Toast.tsx            avisos curtos ("copiado")
      myp/
        scanner.ts           script que roda na página da loja da MYP (scan)
        marketScanner.ts     busca geral da MYP para "Melhores lojas"
        cartScript.ts        script que põe a seleção no carrinho da MYP
        budget.ts            limites para montar o carrinho
        lowest.ts            menor preço de cada carta na MYP, por estado
        prefs.ts             filtros de estado e idioma, ranking de raridade e ordenação
        artKey.ts            identificação da impressão e checagem da arte
    server.ts                servidor da web: banco pelo .env + @fm/api
    scripts/
      fetch-fm-db.ts         extração da base do FM DB, nomes TCG/PT e ícones
      fetch-art-prints.ts    mapa de impressões com a arte do FM
      fetch-tcg-history.ts   primeira impressão no TCG, imagens dos boosters e artes censuradas
      screenshots.mjs        prints do README (instância isolada + navegador headless)
      fixtures/              scan e busca geral de exemplo usados nos prints
  desktop/                   app Electron
    src/
      main.ts                janela, servidor local, protocolo fm://, banco e busca escondida na MYP
      config.ts              config.json em %APPDATA%, connection string criptografada
      preload.ts             expõe à página as Configurações e a busca da MYP
    scripts/
      build.mjs              empacota main e preload (esbuild, com @fm/api e o driver do Mongo)
      screenshots.mjs        print das Configurações (pasta de dados temporária)
    assets/icon.png          ícone do app
packages/
  api/                       @fm/api, compartilhado pela web e pelo desktop
    src/
      index.ts               o que o pacote exporta
      app.ts                 rotas (GET/PUT /api/state) e arquivos do build do front
      repositories/          StateRepository + drivers file, mongo e memory
tsconfig.base.json           opções do TypeScript comuns aos pacotes
docs/DETALHES.md             este arquivo
docs/screenshots/            prints do README e deste arquivo
cartas-para-imprimir/        as cartas que só existem no FM (e a Dark Magic Ritual) e as 151 só do Japão, para imprimir (fora do app); montar/ gera as cartas
.claude/skills/              skill "atualizar-readme" (rodar antes de commit/push)
```
