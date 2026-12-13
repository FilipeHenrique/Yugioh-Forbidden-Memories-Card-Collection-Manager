# FM Collection

## Regra obrigatória: README antes de commit/push

Antes de **todo** `git commit` ou `git push` neste repositório, use a skill **`atualizar-readme`** (`.claude/skills/atualizar-readme/SKILL.md`): confira o que mudou, atualize o `README.md` e, se a interface mudou, refaça os prints com `npm run screenshots` (na raiz faz web e desktop; `-w @fm/web` ou `-w @fm/desktop`, só aquele). Não é preciso fazer isso a cada feature, só ao commitar ou dar push.

## Estrutura (monorepo com npm workspaces)

- `apps/web` (`@fm/web`): front React + `server.ts` (servidor da web). Os `.env`, `data/` e as imagens baixadas ficam aqui.
- `apps/desktop` (`@fm/desktop`): Electron. Usa o build de `apps/web/dist` e o `@fm/api`; o banco é escolhido na tela Configurações e salvo em `%APPDATA%\FM Collection`.
- `packages/api` (`@fm/api`): rotas da API + repositórios (file, mongo, memory), compartilhado. Mudança de banco/rota vale para os dois apps.
- `npm install` só na raiz. Comandos de um pacote: `npm run <script> -w @fm/web`. README, CLAUDE.md, `docs/screenshots` e `.claude/` ficam na raiz.
- A versão do `electron` em `apps/desktop/package.json` é fixa (sem `^`): o electron-builder exige.

## Outras regras do projeto

- **Não afetar o que está rodando localmente.** O usuário costuma ter o Vite (5173) e a API (8787, banco real) no ar. Para rodar, testar, verificar na tela ou tirar prints, use sempre uma instância isolada (`npm run screenshots`, ou API com `STORAGE_DRIVER=memory` na 8790 + Vite na 5180, confirmando que `/api/state` responde 404 "vazio"). Nunca abra o app em 5173/8787 num navegador de teste, nunca derrube ou reinicie os processos do usuário (encerre só os que você subiu) e não edite os `.env`. No desktop, teste sempre com `FM_USER_DATA` apontando para uma pasta temporária, nunca a pasta real do app. Detalhes na skill `atualizar-readme`.
- Segredos (`.env.local`, `.env.production`, `*credentials*`) nunca vão para o git; confira o diff antes de commitar.
- Interface e README em português; termos da coleção: carta **adicionada** / **removida**.
