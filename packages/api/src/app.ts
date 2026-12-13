/**
 * Handler HTTP da API + arquivos do build do front. Usado pelo servidor da web
 * (apps/web/server.ts) e pela versão desktop (apps/desktop), que sobe o mesmo handler
 * dentro do Electron.
 *
 * Rotas:
 *   GET  /api/health  → { ok: true }
 *   GET  /api/state   → estado salvo, ou 404 { error: "vazio" }
 *   PUT  /api/state   → { state } → { updatedAt }
 *   qualquer outra    → arquivo de `dist` (ou index.html, por ser SPA)
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import type { StateRepository } from "./repositories/index.ts";

export type ApiOptions = {
  /**
   * Repositório atual. Função para permitir trocar o banco sem reiniciar (desktop).
   * Pode devolver uma Promise (desktop: espera a conexão que ainda está em andamento). null = indisponível (503).
   */
  getRepo: () => StateRepository | null | Promise<StateRepository | null>;
  /** Pasta do build do front (vite build). */
  dist: string;
  /** Se definido, exige o header x-api-token com este valor. */
  token?: string;
};

const MAX_BODY = 15 * 1024 * 1024; // documentos do Mongo vão até 16 MB

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

export const sendJson = (res: ServerResponse, status: number, body?: unknown) => {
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

export function createApiHandler({ getRepo, dist, token }: ApiOptions) {
  async function serveStatic(req: IncomingMessage, res: ServerResponse) {
    const path = normalize(decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname)).replace(/^([/\\])+/, "");
    let file = join(dist, path);
    if (!file.startsWith(dist)) return sendJson(res, 403);
    try {
      if (!(await stat(file)).isFile()) throw 0;
    } catch {
      file = join(dist, "index.html"); // SPA
    }
    try {
      const data = await readFile(file);
      res.writeHead(200, { "content-type": MIME[extname(file).toLowerCase()] ?? "application/octet-stream" });
      res.end(data);
    } catch {
      sendJson(res, 404, { error: "build não encontrado; rode npm run build" });
    }
  }

  return async (req: IncomingMessage, res: ServerResponse) => {
    try {
      const url = new URL(req.url ?? "/", "http://x");
      if (!url.pathname.startsWith("/api/")) return serveStatic(req, res);

      if (token && req.headers["x-api-token"] !== token) return sendJson(res, 401, { error: "token inválido" });

      if (url.pathname === "/api/health") return sendJson(res, 200, { ok: true });

      if (url.pathname === "/api/state") {
        const repo = await getRepo();
        if (!repo) return sendJson(res, 503, { error: "banco indisponível" });
        if (req.method === "GET") {
          const saved = await repo.get();
          return saved ? sendJson(res, 200, saved) : sendJson(res, 404, { error: "vazio" });
        }
        if (req.method === "PUT") {
          const body = JSON.parse(await readBody(req)) as { state?: unknown };
          if (!body.state || typeof body.state !== "object") return sendJson(res, 400, { error: "state ausente" });
          return sendJson(res, 200, { updatedAt: await repo.put(body.state) });
        }
        return sendJson(res, 405);
      }
      sendJson(res, 404, { error: "rota desconhecida" });
    } catch (e) {
      console.error("[api]", e);
      sendJson(res, 500, { error: (e as Error).message });
    }
  };
}
