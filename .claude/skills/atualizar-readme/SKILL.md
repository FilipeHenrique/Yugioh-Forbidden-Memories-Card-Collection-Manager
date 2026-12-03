---
name: atualizar-readme
description: Revisa e atualiza o README.md (e os prints em docs/screenshots) antes de todo commit ou push neste repositório. Use SEMPRE antes de rodar git commit ou git push, mesmo que a mudança pareça pequena.
---

# Atualizar o README antes de commitar

Este repositório tem uma regra: **nenhum commit ou push sai sem conferir o README**. Não precisa rodar a cada feature; rode quando for commitar ou dar push, olhando tudo o que entrou desde o último commit.

## Antes de tudo: não mexer no que está rodando aqui

O usuário costuma ter o app rodando localmente enquanto você trabalha: o **Vite na porta 5173** e a **API na 8787**, ligada ao **banco real** (MongoDB Atlas). Sempre que for rodar, testar, verificar algo na tela ou tirar prints, faça isso **sem afetar essa instância**:

- **Nunca abra, teste nem tire print em `localhost:5173` ou `:8787`.** Um navegador novo nessas portas carrega o estado do banco e grava de volta: qualquer clique de teste vira dado real.
- **Use sempre uma instância isolada:** `npm run screenshots` já faz isso. Para outros testes, suba você mesmo a API com `STORAGE_DRIVER=memory PORT=8790 MONGODB_URI= node server/index.ts` (sem `--env-file`) e um Vite próprio com `API_TARGET=http://127.0.0.1:8790 node node_modules/vite/bin/vite.js --port 5180 --strictPort --bypass-lock`. Antes de usar, confirme que `GET /api/state` na instância isolada responde **404 "vazio"**; se responder 200, ela está falando com dados reais: pare.
- **Não derrube, reinicie nem reconfigure os processos do usuário.** Encerre só os processos que você mesmo subiu (pelo id da tarefa ou pelo PID que você iniciou), e confira depois que só as portas dele (5173/8787) continuam em uso.
- **Não edite `.env.local`, `.env.production` nem arquivos de credenciais**, e não rode `npm run server`/`npm start` para testar (eles leem esses arquivos).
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

Compare as mudanças com cada seção do `README.md`. Atualize quando a mudança:

| Mudou… | Seção do README |
|---|---|
| Algo que o usuário vê ou faz (tela, botão, fluxo, nome de ação, atalho) | **Funcionalidades** / **Comprar na MYP** |
| Comando do `package.json` (novo, removido, renomeado) | **Rodando** (tabela de comandos) |
| Variável de ambiente, driver de banco, `.env.example` | **Onde a coleção é salva** |
| Fonte de dados, script em `scripts/`, o que vai ou não para o git | **Dados** / **Artes** |
| Arquivo ou pasta nova/removida em `src/`, `server/`, `scripts/` | **Estrutura** |
| Algo da lista de próximos passos foi feito | **Próximos passos** |
| Créditos/fontes externas | **Créditos** |

Regras:
- Escreva para quem usa o app, em português, curto e direto. Use os termos que a interface usa (ex.: "adicionada/removida", não "marcada/desmarcada").
- Remova o que não existe mais (recurso tirado, comando removido). README desatualizado é pior que README curto.
- Mudança puramente interna (refatoração, estilo, teste) sem efeito visível e sem mudar comandos, configuração ou estrutura: **não precisa mexer**. Diga isso explicitamente ao usuário.

## 3. Prints (docs/screenshots)

Se a mudança altera algo que aparece num print (layout, barra, cartas, modais, tela Comprar), refaça os prints:

```bash
npm run screenshots
```

O script sobe uma instância **isolada** (API com `STORAGE_DRIVER=memory`, sem ler `.env`, e um Vite próprio na porta 5180), semeia uma coleção de exemplo com `scripts/fixtures/scan-demo.json` e grava os `.webp` em `docs/screenshots/`. Ele aborta se a API isolada não estiver vazia, para nunca mexer em dados reais. **Nunca** tire prints apontando para o servidor de desenvolvimento do usuário (porta 5173/8787), que fala com o banco real.

Depois:
- Abra 2 ou 3 prints que mudaram e confira se mostram o que o README descreve.
- Se um print novo for necessário (tela nova), adicione o passo em `scripts/screenshots.mjs` e o `![...]` no README. Se um print deixou de fazer sentido, remova o arquivo e a referência.
- Confira que toda imagem citada no README existe:
  ```bash
  grep -o 'docs/screenshots/[a-z-]*\.webp' README.md | sort -u | while read f; do [ -f "$f" ] || echo "FALTA $f"; done
  ```

## 4. Antes de commitar

- `npm run build` precisa passar.
- Inclua o `README.md` e os prints no mesmo commit da mudança.
- Ao responder, diga em uma linha o que foi atualizado no README (ou que não precisou e por quê).
