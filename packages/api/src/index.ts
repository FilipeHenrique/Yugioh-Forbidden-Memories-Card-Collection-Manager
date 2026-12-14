/**
 * @fm/api: o que o servidor da web (apps/web/server.ts) e o desktop (apps/desktop)
 * compartilham.
 *
 * - createApiHandler: rotas GET/PUT /api/state + arquivos do build do front.
 * - createRepository: escolhe o banco (file, mongo, memory) a partir de um objeto
 *   no formato de variáveis de ambiente (STORAGE_DRIVER, MONGODB_URI...).
 */
export { createApiHandler, sendJson, type ApiOptions } from "./app.ts";
export { createRepository, type StateRepository, type StoredState } from "./repositories/index.ts";
