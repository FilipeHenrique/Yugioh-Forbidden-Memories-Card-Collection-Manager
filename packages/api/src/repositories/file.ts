import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { StateRepository, StoredState } from "./types.ts";

/**
 * Grava num arquivo JSON local. Padrão: não precisa de banco nem de dependência.
 * Env: DATA_FILE (padrão ./data/state.json).
 */
export async function createFileRepository(env: NodeJS.ProcessEnv): Promise<StateRepository> {
  const file = resolve(env.DATA_FILE ?? "data/state.json");
  await mkdir(dirname(file), { recursive: true });
  let queue = Promise.resolve<unknown>(undefined); // serializa gravações

  return {
    name: `arquivo (${file})`,
    async get() {
      try {
        const raw = JSON.parse(await readFile(file, "utf8")) as { state: unknown; updatedAt: string };
        return { state: raw.state, updatedAt: new Date(raw.updatedAt) } satisfies StoredState;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    put(state) {
      const updatedAt = new Date();
      const write = async () => {
        // escreve num temporário e renomeia, para não corromper o arquivo se cair no meio
        const tmp = `${file}.tmp`;
        await writeFile(tmp, JSON.stringify({ state, updatedAt }));
        await rename(tmp, file);
        return updatedAt;
      };
      const p = queue.then(write, write);
      queue = p.catch(() => {});
      return p;
    },
    async close() {
      await queue;
    },
  };
}
