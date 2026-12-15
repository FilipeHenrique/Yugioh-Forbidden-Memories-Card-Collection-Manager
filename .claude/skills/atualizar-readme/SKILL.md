---
name: atualizar-readme
description: Revisa e atualiza o README.md (e os prints em docs/screenshots) antes de todo commit ou push neste repositório. Use SEMPRE antes de rodar git commit ou git push, mesmo que a mudança pareça pequena.
---

# Atualizar o README antes de commitar

Este repositório tem uma regra: **nenhum commit ou push sai sem conferir o README**. Não precisa rodar a cada feature; rode quando for commitar ou dar push, olhando tudo o que entrou desde o último commit.

## Antes de tudo: não mexer no que está rodando aqui

O usuário costuma ter o app rodando localmente enquanto você trabalha: o **Vite na porta 5173** e a **API na 8787**, ligada ao **banco real** (MongoDB Atlas). Sempre que for rodar, testar, verificar algo na tela ou tirar prints, faça isso **sem afetar essa instância**:

- **Nunca abra, teste nem tire print em `localhost:5173` ou `:8787`.** Um navegador novo nessas portas carrega o estado do banco e grava de volta: qualquer clique de teste vira dado real.
- **Use sempre uma instância isolada:** `npm run screenshots` já faz isso. Para outros testes, suba você mesmo, **dentro de `apps/web`**, a API com `STORAGE_DRIVER=memory PORT=8790 MONGODB_URI= node server.ts` (sem `--env-file`) e um Vite próprio com `API_TARGET=http://127.0.0.1:8790 node ../../node_modules/vite/bin/vite.js --port 5180 --strictPort --bypass-lock` (com workspaces o vite fica no `node_modules` da raiz). Antes de usar, confirme que `GET /api/state` na instância isolada responde **404 "vazio"**; se responder 200, ela está falando com dados reais: pare.
- **Não derrube, reinicie nem reconfigure os processos do usuário.** Encerre só os processos que você mesmo subiu (pelo id da tarefa ou pelo PID que você iniciou), e confira depois que só as portas dele (5173/8787) continuam em uso.
- **Não edite `.env.local`, `.env.production` nem arquivos de credenciais**, e não rode `npm run server`/`npm start` para testar (eles leem esses arquivos).
- **Desktop (Electron):** rode sempre com `FM_USER_DATA` numa pasta temporária (ex.: `FM_USER_DATA=<pasta-temp> npx electron .` em `apps/desktop`), nunca com a pasta real `%APPDATA%\FM Collection`, que tem as configurações e a coleção do usuário. Para Mongo, use um banco descartável (ex.: `mongodb-memory-server` numa pasta temporária), nunca o Atlas do usuário. Parar a tarefa em background pode não matar o Electron: encerre só os `electron.exe` cuja linha de comando aponta para `Yugioh Collectionpps\desktop`. Se o Windows recusar mover/renomear uma pasta, confira se o terminal persistente (PowerShell) não está com o diretório atual dentro dela.
- **Navegador headless sempre com perfil temporário** (`--user-data-dir` numa pasta nova), nunca o perfil do usuário.
- Arquivos gerados para teste ficam fora do repo (pasta temporária); no repo só entram os prints finais em `docs/screenshots/`.

## 1. Ver o que mudou

```bash
git status --short
git diff --stat HEAD          # o que ainda não foi commitado
git diff HEAD                 # detalhes, se precisar
```

Se for só push de commits já feitos, olhe `git log origin/<branch>..HEAD --stat`.

## 2. Decidir o que precisa mudar no README

A documentação tem duas partes: o `README.md` é curto e apresenta o app (o que dá para fazer, comprar na MYP, cartas para imprimir, instalar, créditos); os detalhes ficam em `docs/DETALHES.md`. As seções da tabela abaixo estão no `docs/DETALHES.md`; mude o `README.md` só quando a mudança altera o que ele resume. Atualize quando a mudança:

| Mudou… | Seção do README |
|---|---|
| Algo que o usuário vê ou faz (tela, botão, fluxo, nome de ação, atalho) | **Funcionalidades** / **Comprar na MYP** |
| Comando de um `package.json` (raiz, `apps/*` ou `packages/*`) | **Rodando** (tabelas de comandos) |
| Tela de Configurações, instalador, comportamento do app desktop | **Versão desktop** |
| Rotas da API ou bancos (`packages/api`) | **Onde a coleção é salva** |
| Variável de ambiente, driver de banco, `.env.example` | **Onde a coleção é salva** |
| Fonte de dados, script em `scripts/`, o que vai ou não para o git | **Dados** / **Artes** |
| Arquivo ou pasta nova/removida em `apps/` ou `packages/` | **Estrutura** |
| Algo da lista de próximos passos foi feito | **Próximos passos** |
| Créditos/fontes externas | **Créditos** |

Regras:
- Escreva para quem usa o app, em português, curto e direto. Use os termos que a interface usa (ex.: "adicionada/removida", não "marcada/desmarcada").
- Remova o que não existe mais (recurso tirado, comando removido). README desatualizado é pior que README curto.
- Mudança puramente interna (refatoração, estilo, teste) sem efeito visível e sem mudar comandos, configuração ou estrutura: **não precisa mexer**. Diga isso explicitamente ao usuário.

## 3. Prints (docs/screenshots)

Se a mudança altera algo que aparece num print (layout, barra, cartas, modais, tela Comprar), refaça os prints:

```bash
npm run screenshots            # na raiz: web + desktop
npm run screenshots -w @fm/web       # só os prints da web
npm run screenshots -w @fm/desktop   # só as Configurações (requer npm run build e npm run build:main -w @fm/desktop)
```

O print do desktop abre o Electron com uma pasta de dados temporária e troca o caminho exibido por `%APPDATA%\FM Collection` (para não vazar o nome de usuário do Windows). O da web sobe uma instância **isolada** (API com `STORAGE_DRIVER=memory`, sem ler `.env`, e um Vite próprio na porta 5180), semeia uma coleção de exemplo com `scripts/fixtures/scan-demo.json` e grava os `.webp` em `docs/screenshots/`. Ele aborta se a API isolada não estiver vazia, para nunca mexer em dados reais. **Nunca** tire prints apontando para o servidor de desenvolvimento do usuário (porta 5173/8787), que fala com o banco real.

Depois:
- Abra 2 ou 3 prints que mudaram e confira se mostram o que o README descreve.
- Se um print novo for necessário (tela nova), adicione o passo em `scripts/screenshots.mjs` e o `![...]` no README. Se um print deixou de fazer sentido, remova o arquivo e a referência.
- Confira que toda imagem citada no README existe:
  ```bash
  grep -o 'docs/screenshots/[a-z-]*\.webp' README.md | sort -u | while read f; do [ -f "$f" ] || echo "FALTA $f"; done
  grep -o 'screenshots/[a-z-]*\.webp' docs/DETALHES.md | sort -u | while read f; do [ -f "docs/$f" ] || echo "FALTA docs/$f"; done
  ```

## 4. Antes de commitar

- Na raiz, `npm run typecheck` (todos os pacotes) e `npm run build` precisam passar.
- Inclua o `README.md` e os prints no mesmo commit da mudança.
- Ao responder, diga em uma linha o que foi atualizado no README (ou que não precisou e por quê).
