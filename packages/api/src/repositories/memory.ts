import type { StateRepository, StoredState } from "./types.ts";

/** Só em memória: some quando o servidor reinicia. Útil para testes. */
export async function createMemoryRepository(): Promise<StateRepository> {
  let saved: StoredState | null = null;
  return {
    name: "memória (não persiste)",
    async get() {
      return saved;
    },
    async put(state) {
      saved = { state: structuredClone(state), updatedAt: new Date() };
      return saved.updatedAt;
    },
    async close() {},
  };
}
