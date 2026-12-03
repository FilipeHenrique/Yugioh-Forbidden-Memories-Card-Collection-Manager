/**
 * API mínima que guarda o estado da coleção. O banco é agnóstico: a API só fala com
 * um StateRepository (./repositories), escolhido por STORAGE_DRIVER — file (padrão,
 * um JSON local), mongo ou memory.
 *
 * Credenciais de banco ficam só aqui no servidor (lidas de .env.local / .env.production).
 * O navegador nunca as vê: ele só fala com GET/PUT /api/state.
 *
 * Em produção (`npm start`) o mesmo processo também serve o build do front (dist/).
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
import { createRepository } from "./repositories/index.ts";

const { API_TOKEN } = process.env;
const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? "127.0.0.1";
const DIST = resolve(import.meta.dirname, "../dist");
const MAX_BODY = 15 * 1024 * 1024; // documentos do Mongo vão até 16 MB

let repo;
try {
  repo = await createRepository();
} catch (e) {
  console.error(`[api] ${(e as Error).message}`);
  process.exit(1);
}
console.log(`[api] armazenamento: ${repo.name}`);

const send = (res: ServerResponse, status: number, body?: unknown) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(body === undefined ? "" : JSON.stringify(body));
};

const readBody = (req: IncomingMessage) =>
  new Promise<string>((ok, fail) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > MAX_BODY) {
        fail(new Error("payload grande demais"));
        req.destroy();
      } else chunks.push(c);
    });
    req.on("end", () => ok(Buffer.concat(chunks).toString("utf8")));
    req.on("error", fail);
  });

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

async function serveStatic(req: IncomingMessage, res: ServerResponse) {
  const path = normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)).replace(/^([/\\])+/, "");
  let file = join(DIST, path);
  if (!file.startsWith(DIST)) return send(res, 403);
  try {
    if (!(await stat(file)).isFile()) throw 0;
  } catch {
    file = join(DIST, "index.html"); // SPA
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    send(res, 404, { error: "build não encontrado; rode npm run build" });
  }
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", "http://x");
    if (!url.pathname.startsWith("/api/")) return serveStatic(req, res);

    if (API_TOKEN && req.headers["x-api-token"] !== API_TOKEN) return send(res, 401, { error: "token inválido" });

    if (url.pathname === "/api/health") return send(res, 200, { ok: true });

    if (url.pathname === "/api/state") {
      if (req.method === "GET") {
        const saved = await repo.get();
        return saved ? send(res, 200, saved) : send(res, 404, { error: "vazio" });
      }
      if (req.method === "PUT") {
        const body = JSON.parse(await readBody(req)) as { state?: unknown };
        if (!body.state || typeof body.state !== "object") return send(res, 400, { error: "state ausente" });
        return send(res, 200, { updatedAt: await repo.put(body.state) });
      }
      return send(res, 405);
    }
    send(res, 404, { error: "rota desconhecida" });
  } catch (e) {
    console.error("[api]", e);
    send(res, 500, { error: (e as Error).message });
  }
}).listen(PORT, HOST, () => console.log(`[api] ouvindo em http://${HOST}:${PORT}`));

for (const sig of ["SIGINT", "SIGTERM"] as const)
  process.on(sig, async () => {
    await repo.close();
    process.exit(0);
  });
