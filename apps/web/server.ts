/**
 * Servidor da versão web. As rotas e os bancos vêm de @fm/api (packages/api), o mesmo
 * código que o desktop usa; aqui só se escolhe o banco pelo .env e se sobe o HTTP.
 * STORAGE_DRIVER: file (padrão, um JSON local), mongo ou memory.
 *
 * Credenciais de banco ficam só aqui no servidor (lidas de .env.local / .env.production).
 * O navegador nunca as vê: ele só fala com GET/PUT /api/state.
 *
 * Em produção (`npm start`) o mesmo processo também serve o build do front (dist/).
 */
import { createServer } from "node:http";
import { resolve } from "node:path";
import { createApiHandler, createRepository } from "@fm/api";

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? "127.0.0.1";

let repo;
try {
  repo = await createRepository();
} catch (e) {
  console.error(`[api] ${(e as Error).message}`);
  process.exit(1);
}
console.log(`[api] armazenamento: ${repo.name}`);

const handler = createApiHandler({
  getRepo: () => repo,
  dist: resolve(import.meta.dirname, "dist"),
  token: process.env.API_TOKEN || undefined,
});

createServer(handler).listen(PORT, HOST, () => console.log(`[api] ouvindo em http://${HOST}:${PORT}`));

for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.on(sig, async () => {
    await repo.close();
    process.exit(0);
  });
